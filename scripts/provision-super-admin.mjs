#!/usr/bin/env node
/**
 * KhataEasy Trusted Server-Side Super Admin Provisioning Script (Firebase Admin SDK + Cloud Shell ADC)
 *
 * Authentication Order (no GOOGLE_APPLICATION_CREDENTIALS file required in Cloud Shell):
 *  1. Standard Firebase Admin SDK `applicationDefault()` (uses GCE/Cloud Shell metadata server,
 *     `gcloud auth application-default login`, or `GOOGLE_APPLICATION_CREDENTIALS` if set).
 *  2. Automatic Cloud Shell fallback via `gcloud auth application-default print-access-token`
 *     or `gcloud auth print-access-token` (when running in Cloud Shell without a JSON key file).
 *  3. Optional `GCP_ACCESS_TOKEN` environment variable.
 *
 * Security Invariants:
 *  - Never hardcodes any password in code or config.
 *  - Never saves temporary password to Firestore, logs, or files.
 *  - Enforces unique `username: "owner"` in Firestore `/admin_users`.
 *  - Runs pre-flight Firebase Auth & Firestore IAM checks before any mutation (and in `--dry-run`).
 *  - Stores ONLY metadata (`uid`, `username`, `email`, `role`, `isActive`, `mustChangePassword`) in Firestore.
 *
 * Usage (Google Cloud Shell — no JSON key needed):
 *   npm run admin:provision -- --dry-run
 *   npm run admin:provision -- --email=akashraj8434@gmail.com
 *
 * Optional flags:
 *   --email=<email>           Verified owner email for Firebase Auth (default: akashraj8434@gmail.com)
 *   --reset-temp-password     Rotates a new one-time temporary password if `owner` already exists
 *   --dry-run                 Verifies ADC, IAM permissions, and duplicate-owner checks without mutating data
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { initializeFirestore, FieldValue } from 'firebase-admin/firestore';

const ROOT = process.cwd();
const APPLET_CONFIG_PATH = path.join(ROOT, 'firebase-applet-config.json');

if (!fs.existsSync(APPLET_CONFIG_PATH)) {
  console.error('❌ firebase-applet-config.json not found in workspace root.');
  process.exit(1);
}

const appletConfig = JSON.parse(fs.readFileSync(APPLET_CONFIG_PATH, 'utf8'));
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || appletConfig.projectId;
const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)';
const USERNAME = 'owner';

// Ensure Google Auth & Firestore client SDKs resolve the intended quota/target project in Cloud Shell
if (!process.env.GOOGLE_CLOUD_PROJECT) process.env.GOOGLE_CLOUD_PROJECT = PROJECT_ID;
if (!process.env.GCLOUD_PROJECT) process.env.GCLOUD_PROJECT = PROJECT_ID;

const args = process.argv.slice(2);
const argMap = new Map();
for (const raw of args) {
  if (raw.startsWith('--')) {
    const [k, ...rest] = raw.slice(2).split('=');
    argMap.set(k, rest.length > 0 ? rest.join('=') : 'true');
  }
}

const ownerEmail = (
  argMap.get('email') ||
  process.env.SUPER_ADMIN_EMAIL ||
  'akashraj8434@gmail.com'
)
  .trim()
  .toLowerCase();

const allowResetTempPassword = argMap.get('reset-temp-password') === 'true';
const dryRun = argMap.get('dry-run') === 'true';

if (!ownerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
  console.error('❌ Invalid owner email. Pass --email=your-owner-email@domain.com');
  process.exit(1);
}

/**
 * Generates a cryptographically strong 20-character temporary password via CSPRNG.
 */
function generateSecureTemporaryPassword(length = 20) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+?';
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[crypto.randomInt(0, upper.length)],
    upper[crypto.randomInt(0, upper.length)],
    lower[crypto.randomInt(0, lower.length)],
    lower[crypto.randomInt(0, lower.length)],
    digits[crypto.randomInt(0, digits.length)],
    digits[crypto.randomInt(0, digits.length)],
    symbols[crypto.randomInt(0, symbols.length)],
    symbols[crypto.randomInt(0, symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

function tryGcloudAccessToken(gcloudArgs) {
  try {
    const token = execFileSync('gcloud', gcloudArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 8000,
    }).trim();
    return token || null;
  } catch {
    return null;
  }
}

function createStaticTokenCredential(initialToken) {
  let cachedToken = initialToken;
  return {
    async getAccessToken() {
      // Refresh via gcloud when invoked again if possible
      return {
        access_token: cachedToken,
        expires_in: 3600,
      };
    },
    setToken(next) {
      cachedToken = next;
    },
  };
}

/**
 * Resolves Firebase Admin SDK credential prioritizing Cloud Shell / ADC without requiring
 * GOOGLE_APPLICATION_CREDENTIALS.
 */
async function resolveAdminCredential() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    const resolvedPath = path.isAbsolute(process.env.GOOGLE_APPLICATION_CREDENTIALS)
      ? process.env.GOOGLE_APPLICATION_CREDENTIALS
      : path.resolve(ROOT, process.env.GOOGLE_APPLICATION_CREDENTIALS);
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(
        `GOOGLE_APPLICATION_CREDENTIALS points to missing file: ${resolvedPath}`
      );
    }
  }

  if (process.env.GCP_ACCESS_TOKEN) {
    return {
      source: 'GCP_ACCESS_TOKEN environment variable',
      credential: createStaticTokenCredential(process.env.GCP_ACCESS_TOKEN.trim()),
    };
  }

  // 1. Standard Firebase Admin ADC (Cloud Shell metadata / gcloud ADC file / service account JSON)
  const adc = applicationDefault();
  try {
    const tokenObj = await adc.getAccessToken();
    if (tokenObj?.access_token) {
      const source = process.env.GOOGLE_APPLICATION_CREDENTIALS
        ? 'GOOGLE_APPLICATION_CREDENTIALS service account'
        : process.env.CLOUD_SHELL === 'true' || process.env.DEVSHELL_CLIENT_PORT
        ? 'Google Cloud Shell Application Default Credentials (ADC)'
        : 'Application Default Credentials (ADC)';
      return { source, credential: adc };
    }
  } catch (adcErr) {
    // 2. Cloud Shell fallback: user may be signed in via `gcloud auth login` without ADC file yet
    const adcCliToken = tryGcloudAccessToken(['auth', 'application-default', 'print-access-token']);
    if (adcCliToken) {
      return {
        source: 'gcloud auth application-default CLI token',
        credential: createStaticTokenCredential(adcCliToken),
      };
    }

    const gcloudUserToken = tryGcloudAccessToken(['auth', 'print-access-token']);
    if (gcloudUserToken) {
      return {
        source: 'Google Cloud Shell active gcloud user session (gcloud auth print-access-token)',
        credential: createStaticTokenCredential(gcloudUserToken),
      };
    }

    throw new Error(
      [
        `Unable to load Google Application Default Credentials (ADC): ${adcErr?.message || adcErr}`,
        'Remediation in Google Cloud Shell:',
        `  1. gcloud config set project ${PROJECT_ID}`,
        '  2. gcloud auth application-default login',
        `  3. gcloud auth application-default set-quota-project ${PROJECT_ID}`,
        'Or set GOOGLE_APPLICATION_CREDENTIALS=/secure/path/service-account.json.',
      ].join('\n')
    );
  }

  throw new Error('ADC returned an empty access token.');
}

/**
 * Formats Firebase Admin / IAM / API errors with exact codes and actionable IAM roles.
 */
function formatAdminFailure(err, stage) {
  const code = String(err?.code || err?.errorInfo?.code || '');
  const message = String(err?.errorInfo?.message || err?.message || err || 'Unknown error');
  const combined = `${code} ${message}`.toLowerCase();

  const lines = [`❌ Failed during [${stage}]`, `   Error Code   : ${code || 'UNKNOWN'}`, `   Exact Detail : ${message}`];

  if (
    combined.includes('permission_denied') ||
    combined.includes('insufficient-permission') ||
    combined.includes('caller does not have permission') ||
    combined.includes('403')
  ) {
    lines.push('   Diagnosis    : Missing IAM permission or API consumer quota project.');
    lines.push('   Required IAM Roles on the active Cloud Shell user / service account:');
    lines.push('     - roles/firebaseauth.admin      (Firebase Authentication Admin)');
    lines.push('     - roles/datastore.user          (Cloud Datastore / Firestore User)');
    lines.push('     - roles/serviceusage.serviceUsageConsumer (required for ADC quota project)');
    lines.push(`   Fix quota    : gcloud auth application-default set-quota-project ${PROJECT_ID}`);
  } else if (
    combined.includes('unauthenticated') ||
    combined.includes('invalid authentication credentials') ||
    combined.includes('401') ||
    combined.includes('invalid_grant')
  ) {
    lines.push('   Diagnosis    : Expired or unauthenticated ADC session.');
    lines.push('   Fix in Cloud Shell: gcloud auth application-default login');
  } else if (
    combined.includes('not been used in project') ||
    combined.includes('it is disabled') ||
    combined.includes('apis/api/identitytoolkit.googleapis.com') ||
    combined.includes('apis/api/firestore.googleapis.com') ||
    code === 'auth/internal-error'
  ) {
    lines.push(
      '   Diagnosis    : Identity Toolkit / Firestore API is disabled on the ADC quota project, or active ADC belongs to a different GCP runtime project.'
    );
    lines.push(`   Verify project & ADC in Google Cloud Shell:`);
    lines.push(`     1. gcloud config set project ${PROJECT_ID}`);
    lines.push('     2. gcloud auth application-default login');
    lines.push(`     3. gcloud auth application-default set-quota-project ${PROJECT_ID}`);
    lines.push(
      `     4. gcloud services enable identitytoolkit.googleapis.com firestore.googleapis.com --project=${PROJECT_ID}`
    );
  } else if (combined.includes('not_found') && stage.includes('Firestore')) {
    lines.push(`   Diagnosis    : Firestore database "${DATABASE_ID}" not found in project "${PROJECT_ID}".`);
  }

  return lines.join('\n');
}

async function runPreflightAndDuplicateChecks(adminAuth, adminDb) {
  // Check 1: Firebase Auth IAM read check
  let existingAuthUser = null;
  try {
    existingAuthUser = await adminAuth.getUserByEmail(ownerEmail);
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      existingAuthUser = null;
    } else {
      throw { stage: 'Firebase Auth Pre-flight (getUserByEmail)', err };
    }
  }

  // Check 2: Firestore custom database IAM read + unique `username: "owner"` check
  let existingOwnerDocs = [];
  let existingSuperAdmins = [];
  try {
    const [ownerSnap, superSnap] = await Promise.all([
      adminDb.collection('admin_users').where('username', '==', USERNAME).limit(5).get(),
      adminDb.collection('admin_users').where('role', '==', 'superadmin').limit(5).get(),
    ]);

    existingOwnerDocs = ownerSnap.docs.map(d => {
      const data = d.data() || {};
      return {
        uid: data.uid || d.id,
        email: String(data.email || '').toLowerCase(),
        username: data.username,
        role: data.role,
        isActive: Boolean(data.isActive),
      };
    });

    existingSuperAdmins = superSnap.docs.map(d => {
      const data = d.data() || {};
      return {
        uid: data.uid || d.id,
        email: String(data.email || '').toLowerCase(),
        username: data.username,
        isActive: Boolean(data.isActive),
      };
    });
  } catch (err) {
    throw { stage: `Firestore Pre-flight (db=${DATABASE_ID})`, err };
  }

  // Enforce unique `owner` username across UIDs and emails
  const conflictingOwner = existingOwnerDocs.find(
    doc => doc.email !== ownerEmail || (existingAuthUser && doc.uid !== existingAuthUser.uid)
  );
  if (conflictingOwner) {
    throw new Error(
      `Duplicate-owner blocked: username "${USERNAME}" is already assigned to UID ${conflictingOwner.uid} (${conflictingOwner.email}).`
    );
  }

  const conflictingSuperAdmin = existingSuperAdmins.find(
    doc => doc.email !== ownerEmail && doc.isActive
  );
  if (conflictingSuperAdmin) {
    throw new Error(
      `Duplicate superadmin detected: active superadmin already exists for UID ${conflictingSuperAdmin.uid} (${conflictingSuperAdmin.email}).`
    );
  }

  const sameOwnerDoc = existingOwnerDocs.find(doc => doc.email === ownerEmail) || null;
  if (sameOwnerDoc && !allowResetTempPassword && !dryRun) {
    throw new Error(
      `Super Admin "${USERNAME}" (${sameOwnerDoc.uid}) is already provisioned. Pass --reset-temp-password only if you intentionally want to rotate a temporary password.`
    );
  }

  return {
    existingAuthUser,
    sameOwnerDoc,
    existingOwnerDocs,
  };
}

async function main() {
  console.log('🔐 KhataEasy Super Admin Server-Side Provisioning (Firebase Admin SDK)');
  console.log(`   Project ID : ${PROJECT_ID}`);
  console.log(`   Database   : ${DATABASE_ID}`);
  console.log(`   Username   : ${USERNAME}`);
  console.log(`   Auth Email : ${ownerEmail}`);
  console.log(
    `   Mode       : ${
      dryRun
        ? 'DRY RUN (ADC + IAM + duplicate checks only)'
        : allowResetTempPassword
        ? 'ROTATE TEMP PASSWORD'
        : 'INITIAL PROVISION'
    }`
  );
  console.log('');

  let resolved;
  try {
    resolved = await resolveAdminCredential();
  } catch (err) {
    console.error('❌ Credential Error:\n' + (err?.message || err));
    process.exit(1);
  }
  console.log(`✅ Credential Source: ${resolved.source}`);

  const app = initializeApp({
    credential: resolved.credential,
    projectId: PROJECT_ID,
  });
  const adminAuth = getAuth(app);
  const adminDb =
    DATABASE_ID === '(default)'
      ? initializeFirestore(app, { preferRest: true })
      : initializeFirestore(app, { preferRest: true }, DATABASE_ID);

  // Pre-flight IAM & Duplicate-Owner Checks
  let checkResult;
  try {
    checkResult = await runPreflightAndDuplicateChecks(adminAuth, adminDb);
  } catch (wrapped) {
    if (wrapped && wrapped.stage && wrapped.err) {
      console.error(formatAdminFailure(wrapped.err, wrapped.stage));
    } else {
      console.error('❌ Pre-flight Check Failed:', wrapped?.message || wrapped);
    }
    process.exit(1);
  }

  const { existingAuthUser, sameOwnerDoc } = checkResult;
  console.log(
    `   Auth Account Status     : ${
      existingAuthUser ? `Exists (UID: ${existingAuthUser.uid})` : 'Not yet created'
    }`
  );
  console.log(
    `   Firestore /admin_users  : ${
      sameOwnerDoc ? `Exists (UID: ${sameOwnerDoc.uid}, isActive=${sameOwnerDoc.isActive})` : 'Not yet provisioned'
    }`
  );

  if (dryRun) {
    if (sameOwnerDoc && !allowResetTempPassword) {
      console.log(
        'ℹ️  Note: `owner` already exists; live run would block duplicate creation unless --reset-temp-password is passed.'
      );
    }
    console.log(
      '✅ Dry run passed: ADC authenticated, Firebase Auth & Firestore IAM verified, no duplicate owner conflict.'
    );
    return;
  }

  // Generate CSPRNG temporary password (never saved to Firestore, disk, or logs)
  const tempPassword = generateSecureTemporaryPassword(20);

  let uid;
  let actionName;
  try {
    if (!existingAuthUser) {
      const created = await adminAuth.createUser({
        email: ownerEmail,
        password: tempPassword,
        displayName: 'Platform Owner',
        emailVerified: true,
        disabled: false,
      });
      uid = created.uid;
      actionName = 'SUPER_ADMIN_PROVISIONED';
    } else {
      uid = existingAuthUser.uid;
      await adminAuth.updateUser(uid, {
        password: tempPassword,
        displayName: 'Platform Owner',
        emailVerified: true,
        disabled: false,
      });
      actionName = sameOwnerDoc ? 'SUPER_ADMIN_TEMP_PASSWORD_ROTATED' : 'SUPER_ADMIN_PROVISIONED';
    }
  } catch (err) {
    console.error(formatAdminFailure(err, 'Firebase Auth User Provisioning'));
    process.exit(1);
  }

  // Persist ONLY non-secret metadata to custom Firestore database
  try {
    const adminRef = adminDb.collection('admin_users').doc(uid);
    const metadataPayload = {
      uid,
      username: USERNAME,
      email: ownerEmail,
      name: 'Platform Owner',
      role: 'superadmin',
      isActive: true,
      mustChangePassword: true,
      provisionedBy: 'cloud_shell_adc_admin_sdk',
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!sameOwnerDoc) {
      metadataPayload.createdAt = FieldValue.serverTimestamp();
    }
    await adminRef.set(metadataPayload, { merge: true });

    const auditId = `aa_prov_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    await adminDb.collection('admin_audit_logs').doc(auditId).set({
      id: auditId,
      action: actionName,
      actorUid: uid,
      actorEmail: ownerEmail,
      actorRole: 'superadmin',
      details: `Server-side Admin SDK provisioning for username=${USERNAME} (mustChangePassword=true)`,
      timestampIso: new Date().toISOString(),
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error(formatAdminFailure(err, `Firestore Metadata Write (db=${DATABASE_ID})`));
    process.exit(1);
  }

  console.log('');
  console.log('✅ Super Admin provisioned successfully via Firebase Admin SDK.');
  console.log('------------------------------------------------------------------');
  console.log(`   UID                : ${uid}`);
  console.log(`   Username           : ${USERNAME}`);
  console.log(`   Firebase Email     : ${ownerEmail}`);
  console.log(`   Role               : superadmin`);
  console.log(`   isActive           : true`);
  console.log(`   mustChangePassword : true`);
  console.log(`   Temporary Password : ${tempPassword}`);
  console.log('------------------------------------------------------------------');
  console.log('⚠️  ONE-TIME CREDENTIAL WARNING:');
  console.log('   1. Copy this temporary password now — it is NOT stored in Firestore or any file.');
  console.log('   2. Sign in at https://khataeasy-admin.pages.dev (or https://admin.bsmofficial.in) using username "owner".');
  console.log('   3. You will be forced to change this password before any Admin Dashboard access is allowed.');
  console.log('   4. Clear your Cloud Shell terminal scrollback/history after saving it securely.');
}

main().catch(err => {
  console.error('❌ Provisioning failed:', err?.message || err);
  process.exit(1);
});
