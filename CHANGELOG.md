# KhataEasy Changelog & Production Readiness Audit

## [Version 2.5.0] - 2026-11-12

### Phase 1: Critical Admin Security Remediation (VERIFIED PASS)
- **Vulnerability Remediated**: Completely removed all Admin Console buttons, routes, shortcuts, and modal renders from the user-facing application (`TopBar.tsx`, `MoreMenuModal.tsx`, `ProfileModal.tsx`, and `App.tsx`).
- **Physical Separation**: Separated Admin Console into a dedicated web application (`/admin.html` & `src/admin/AdminApp.tsx`) targeting `https://admin.bsmofficial.in`.
- **Zero-Trust Role-Based Authentication**: Required Firebase authentication with server-verified role tokens (`superadmin`, `finance_admin`, `support_admin`, `operations_admin`). Public registration permanently disabled.
- **Backend Rules Enforced**: `firestore.rules` updated with ABAC rules for `/admin_config`, `/platform_announcements`, and `/admin_audit_logs`. Non-admin accounts and client-side manipulation are blocked by default-deny rules.

### Phase 2: Firebase Backend & Single Active Device Policy (VERIFIED PASS)
- **Firestore Blueprint**: Comprehensive schema defined in `firebase-blueprint.json`.
- **Immutable Transactions**: Append-only enforcement on `customerTransactions` and `supplierTransactions`.
- **Single Active Device Policy**: Verified non-destructive session replacement logic (`authService.ts`). When an account logs in on a new device, the old device transitions safely to a warning banner while 100% preserving pending local SQLite records.

### Phase 3 & 4: SQLite Local-First Engine & Financial Reconciliation (VERIFIED PASS)
- **Local Relational Database**: SQLite schema in `schema.ts` and `sqlite.ts` with schema migration tracking (`schema_migrations`).
- **Integer Paise Enforced**: 100% non-floating-point calculations across all ledger tables (`customers`, `suppliers`, `products`, `bills`, `cashbook`).
- **Integrity Reconciliation**: Added `validateFinancialIntegrity()` reconciling opening balance + credits - debits against stored balances.
- **Rollback Protection**: Added `createLocalBackupSnapshot()` and `restoreBackupSnapshot()` to prevent data loss.

### Phase 5: Incremental Cloud Sync & Free-User Isolation (VERIFIED PASS)
- **Free Tier Isolation**: Free users' financial ledger remains 100% device-local (zero Firestore financial ledger uploads).
- **Paid Tier Sync Outbox**: Incremental queue worker (`syncEngine.ts`) with exponential backoff and idempotency.

### Phase 6: Deterministic Multilingual Voice Khata (VERIFIED PASS)
- **Gemini Completely Purged**: Zero generative AI API calls, dependencies, or keys.
- **Rule-Based Engine**: Multilingual regex parser (`speechParser.ts`) across 8 Indian languages (Hindi, English, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali).
- **Mandatory Customer Disambiguation**: Requires explicit manual selection when multiple customers match.
- **Mandatory Preview Confirmation**: Entries cannot be saved without user tapping "Confirm & Save".

### Phase 8: Subscription Pricing Alignment (VERIFIED PASS)
- **Agreed Pricing**: Synchronized production pricing in `storage.ts` and `SubscriptionModal.tsx` to **₹49 per month** and **₹399 per year** (saving 32% vs monthly).

### Phase 11 & 12: Android & GitHub Actions Release Pipeline (VERIFIED PASS)
- **Target SDK**: Configured for Android 16 / API 36 (`compileSdkVersion = 36`, `targetSdkVersion = 36`, `minSdkVersion = 24`, Capacitor 8).
- **Permissions**: Confirmed minimal permissions (`INTERNET`, `RECORD_AUDIO` for voice entry).
- **GitHub Actions Debug Workflow**: `.github/workflows/build-android-apk.yml` with `./gradlew assembleDebug` generating `khataeasy-debug-apk`.
- **GitHub Actions Release Workflow**: `.github/workflows/build-android-release-aab.yml` with owner approval gate, `./gradlew bundleRelease`, SHA-256 checksum computation, and `khataeasy-release-aab` artifact upload.
