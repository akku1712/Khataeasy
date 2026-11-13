# KhataEasy — Cloudflare Pages Hosting & Android APK Build Guide

This repository acts as the single source of truth for:
1. **Main Consumer Web App** (`https://bsmofficial.in` preserved / `https://khataeasy-app.pages.dev`) — Cloudflare Pages project `khataeasy-app`
2. **Isolated Admin Console** (`https://khataeasy-admin.pages.dev`, preserving `https://admin.bsmofficial.in` for future use) — Cloudflare Pages project `khataeasy-admin`
3. **Android Application** (`com.khataeasy.app`) — Capacitor 8 APK/AAB via GitHub Actions

Standard `npm run build` (`vite build`) always produces both `dist/index.html` and `dist/admin.html` cleanly, preserving `webDir: "dist"` for Capacitor Android (`npx cap sync android`).

---

## 1. Cloudflare Pages Setup (2 Separate Projects from Same GitHub Repo)

### Project A: Main Consumer App (`bsmofficial.in`)
- **Cloudflare Dashboard**: Workers & Pages → Create → Pages → Connect to Git → Select KhataEasy repository.
- **Project Name**: `khataeasy-app`
- **Production Branch**: `main` (or `master`, whichever is your default branch)
- **Framework Preset**: `None` (or Vite, overridden below)
- **Build Command**:
  ```bash
  npm run build:cf:app
  ```
- **Build Output Directory**:
  ```text
  dist-cf-app
  ```
- **Root Directory**: `/`
- **Environment Variables** (Production & Preview):
  - `NODE_VERSION` = `22`
  - `NPM_FLAGS` = `--legacy-peer-deps`
- **What this build does**:
  - Compiles both `dist/index.html` and `dist/admin.html` cleanly.
  - Stages `dist-cf-app/` with `index.html`, `privacy.html`, `terms.html`, `assets/`, `_redirects`, and `_headers`.
  - Strips `admin.html` from `dist-cf-app/` so `/admin.html` is never exposed on `bsmofficial.in`.

### Project B: Isolated Admin Console (`khataeasy-admin.pages.dev`)
- **Cloudflare Dashboard**: Workers & Pages → Create → Pages → Connect to Git → Select the same KhataEasy repository.
- **Project Name**: `khataeasy-admin`
- **Active Origin**: `https://khataeasy-admin.pages.dev` (custom domain `admin.bsmofficial.in` preserved for future cutover)
- **Production Branch**: `main` (or `master`)
- **Framework Preset**: `None`
- **Build Command**:
  ```bash
  npm run build:cf:admin
  ```
- **Build Output Directory**:
  ```text
  dist-cf-admin
  ```
- **Root Directory**: `/`
- **Environment Variables** (Production & Preview):
  - `NODE_VERSION` = `22`
  - `NPM_FLAGS` = `--legacy-peer-deps`
  - Optional: `VITE_ALLOWED_ADMIN_ORIGINS` = `https://khataeasy-admin.pages.dev,https://admin.bsmofficial.in`
- **What this build does**:
  - Compiles both `dist/index.html` and `dist/admin.html`.
  - Promotes `admin.html` to `dist-cf-admin/index.html` so `https://khataeasy-admin.pages.dev/` loads the Admin Console directly at root `/`.
  - Applies `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store` on HTML, and `Cross-Origin-Opener-Policy: same-origin-allow-popups` for Firebase Google Sign-In.

---

## 2. Custom Domain & SSL Mapping in Cloudflare (Preserved for Future Cutover)

1. **In `khataeasy-app` → Custom domains → Set up a custom domain**:
   - Add `bsmofficial.in` (and optionally `www.bsmofficial.in`).
   - Since `bsmofficial.in` DNS is managed in Cloudflare, Cloudflare Pages will create the proxied CNAME/ALIAS DNS record automatically.
2. **In `khataeasy-admin` → Custom domains (Optional / Future)**:
   - Immediately test and operate on `https://khataeasy-admin.pages.dev` (Cloudflare Pages provides automatic SSL).
   - When ready for custom-domain cutover, add `admin.bsmofficial.in` (`admin` CNAME → `khataeasy-admin.pages.dev`).
3. **Cloudflare SSL/TLS Mode**:
   - Set **SSL/TLS → Overview** for zone `bsmofficial.in` to **Full (strict)**.
   - Wait until domains show **Active** SSL status before testing login.

---

## 3. Firebase Configuration & Security Notes (Zero Secret Exposure)

- Web Firebase config is read from `firebase-applet-config.json` (Project ID: `substantial-access-dsmzh`, Firestore DB: `ai-studio-bharatdigitalkha-4a86c639-0eef-4b73-9d53-703eb0eca4d3`).
- Do **NOT** store Firebase service account JSON files, private keys, or Android `.keystore` files in the GitHub repository or Cloudflare Pages environment variables.
- **Required Firebase Console Settings (Owner Action)**:
  1. **Firebase Console → Authentication → Settings → Authorized domains**: Ensure ALL of these are present:
     - `khataeasy-admin.pages.dev` *(Required for Admin login & Google Sign-In)*
     - `khataeasy-app.pages.dev` *(if using Pages URL for main app)*
     - `bsmofficial.in` *(preserved)*
     - `admin.bsmofficial.in` *(preserved for future cutover)*
     - `substantial-access-dsmzh.firebaseapp.com` *(default Firebase authDomain)*
  2. **Firebase Console → Authentication → Sign-in method**:
     - Confirm **Google** is enabled and verify **Email/Password** & **Phone** providers are enabled before testing those flows.
  3. **Firestore Rules**: `firestore.rules` is identity/RBAC-gated (zero domain restriction); deploy only when you explicitly approve deployment.

---

## 4. Android APK Build Compatibility (Capacitor 8 + GitHub Actions)

- **Workflow**: `.github/workflows/build-android-apk.yml`
- **Build Stack**: Node.js 22, Java JDK 21 (Temurin), Android SDK 36 (`platform-tools`, `platforms;android-36`, `build-tools;36.0.0`), Capacitor 8 (`appId: com.khataeasy.app`).
- **Execution Sequence**:
  1. `npm ci --legacy-peer-deps`
  2. `npm run build` (uses `dist/` with `index.html`)
  3. `npx cap sync android`
  4. `./gradlew assembleDebug --no-daemon --stacktrace` (in `android/`)
  5. Artifact uploaded as `khataeasy-debug-apk` (`app-debug.apk`).
- Trigger manually via GitHub **Actions → Build Android Debug APK → Run workflow**, or push to `main`/`master`.
