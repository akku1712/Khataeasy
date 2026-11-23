# KhataEasy — Indian Digital Khata & Everyday Utility Platform

Offline-first shop ledger (`Udhaar`/`Jama`), supplier khata, GST/thermal POS billing, inventory & master catalogue, daily cashbook, personal expense tracker, and isolated Single-Owner Admin Governance Console built for **Cloudflare Pages**, **Cloudflare Workers**, **Cloudflare D1**, and **Capacitor Android**.

---

## Architecture Overview

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **AI Studio Preview** | React + Vite (Frontend Only) | Zero-backend local browser preview with realistic sample Shop, Personal & Owner datasets |
| **Consumer Web App** | React + TypeScript + Vite → **Cloudflare Pages** (`dist-cf-app/`) | Hosted at `bsmofficial.in` / `khataeasy-app.pages.dev` |
| **Owner Admin Console** | Isolated Entry (`admin.html`) → **Cloudflare Pages** (`dist-cf-admin/`) | Single-Owner Console hosted at `khataeasy-admin.pages.dev` (preserving `admin.bsmofficial.in`) |
| **Backend API** | **Cloudflare Workers** (`workers/api/src/index.ts`) | Email/password auth, PBKDF2 hashing, HMAC + D1 sessions, rate limiting, sync, support & owner endpoints |
| **Database** | **Cloudflare D1** (`workers/api/migrations/0001_initial_schema.sql`) | Transactional SQLite/D1 storage with `sync_idempotency_keys` preventing duplicate commits |
| **Mobile (Offline-First)** | **Capacitor 8 Android** (`com.khataeasy.app`) | Local SQLite schema & offline queue preservation |

---

## 1. Local Development & AI Studio Preview (Frontend Only)

Frontend preview requires **no Cloudflare account, database, or environment variables**:

```bash
npm install --legacy-peer-deps
npm run dev
```

- Consumer App Preview: `http://localhost:3000/` (click **Preview Sample Store** on onboarding or explore offline).
- Single-Owner Console Preview: `http://localhost:3000/admin.html` (click **Enter Owner Preview** to inspect all Owner Console modules interactively).

---

## 2. Production Cloudflare Deployment (GitHub Integrated)

### Step A: Provision Cloudflare D1 & Worker API
1. Create a D1 database:
   ```bash
   npx wrangler d1 create khataeasy-db
   ```
2. Update `database_id` inside `workers/api/wrangler.toml`.
3. Apply SQL migrations:
   ```bash
   npm run cf:d1:migrate:remote
   ```
4. Configure private Worker runtime secrets (never commit to Git or `VITE_*` variables):
   ```bash
   npx wrangler secret put SESSION_SIGNING_SECRET --config workers/api/wrangler.toml
   npx wrangler secret put OWNER_BOOTSTRAP_SECRET --config workers/api/wrangler.toml
   npx wrangler secret put RESEND_API_KEY --config workers/api/wrangler.toml # optional email sender
   ```
5. Deploy Worker:
   ```bash
   npm run cf:worker:deploy
   ```
6. Verify health endpoint:
   ```bash
   curl https://<your-worker-url>/api/health
   ```

### Step B: Connect Cloudflare Pages to GitHub
Connect this repository to two Cloudflare Pages projects (details in `docs/CLOUDFLARE_PAGES_AND_APK_SETUP.md`):

1. **Consumer App (`khataeasy-app`)**
   - Build command: `npm run build:cf:app`
   - Output directory: `dist-cf-app`
   - Env vars: `NODE_VERSION=22`, `NPM_FLAGS=--legacy-peer-deps`, `VITE_API_BASE_URL=https://<your-worker-url>`

2. **Single-Owner Admin Console (`khataeasy-admin`)**
   - Build command: `npm run build:cf:admin`
   - Output directory: `dist-cf-admin`
   - Env vars: `NODE_VERSION=22`, `NPM_FLAGS=--legacy-peer-deps`, `VITE_API_BASE_URL=https://<your-worker-url>`

---

## 3. Single-Owner Admin Console Governance

- **Strict Single-Owner Model**: Only the authorized Application Owner (`akashraj8434@gmail.com`) can authenticate. Public admin registration and multi-admin/staff roles do not exist.
- **Controlled One-Time Bootstrap**: Visit `https://khataeasy-admin.pages.dev` → **First-Time Setup**, enter `akashraj8434@gmail.com`, a 12+ character strong password, and the Worker `OWNER_BOOTSTRAP_SECRET`.
- **Mandatory Password Rotation**: On first login, dashboard routes return `403` until initial password rotation succeeds.

---

## 4. Android Debug APK Build (Capacitor 8)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug --no-daemon
```

Automated APK builds run in GitHub Actions via `.github/workflows/build-android-apk.yml`.
