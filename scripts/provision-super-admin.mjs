#!/usr/bin/env node
/**
 * KhataEasy Trusted Server-Side Super Admin Provisioning Script
 *
 * Security properties:
 *  - Runs ONLY in a trusted operator environment using Google Service Account credentials
 *    (GOOGLE_APPLICATION_CREDENTIALS) or explicit short-lived GCP OAuth2 access token.
 *  - Never hardcodes any password in source code or repository.
 *  - Enforces unique `username: "owner"` across Firestore `/admin_users`.
 *  - Generates a cryptographically random 20-character temporary password using `node:crypto`.
 *  - Stores password ONLY inside Firebase Authentication (never writes plaintext/hashes to Firestore).
 *  - Stores ONLY safe metadata in Firestore `/admin_users/{uid}`:
 *      uid, username ("owner"), email, name, role ("superadmin"), isActive (true),
 *      mustChangePassword (true), createdAt, updatedAt, provisionedBy
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json \
 *     node scripts/provision-super-admin.mjs --email=owner@example.com
 *
 * Optional flags:
 *   --email=<email>           Verified owner email for Firebase Auth (defaults to SUPER_ADMIN_EMAIL or akashraj8434@gmail.com)
 *   --reset-temp-password     If `owner` already exists, rotates a new temporary password and sets mustChangePassword=true
 *   --dry-run                 Validates credentials/config without mutating Auth or Firestore
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const APPLET_CONFIG_PATH = path.join(ROOT, 'firebase-applet-config.json');

if (!fs.existsSync(APPLET_CONFIG_PATH)) {
  console.error('❌ firebase-applet-config.json not found in workspace root.');
  process.exit(1);
}

const appletConfig = JSON.parse(fs.readFileSync(APPLET_CONFIG_PATH, 'utf8'));
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || appletConfig.projectId;
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)';
const USERNAME = 'owner';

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
 * Generates a cryptographically strong temporary password (20 chars)
 * using Node's CSPRNG (crypto.randomInt).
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

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken() {
  if (process.env.GCP_ACCESS_TOKEN) {
    return process.env.GCP_ACCESS_TOKEN.trim();
  }

  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credPath) {
    console.error(
      '❌ Missing credentials. Set GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json (never commit keys to git).'
    );
    process.exit(1);
  }

  const resolvedPath = path.isAbsolute(credPath) ? credPath : path.resolve(ROOT, credPath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`❌ Service account JSON file not found at: ${resolvedPath}`);
    process.exit(1);
  }

  const sa = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  if (!sa.client_email || !sa.private_key) {
    console.error('❌ Invalid service account JSON: missing client_email or private_key.');
    process.exit(1);
  }

  if (sa.project_id && sa.project_id !== PROJECT_ID) {
    console.error(
      `❌ Service account project_id (${sa.project_id}) does not match configured project (${PROJECT_ID}).`
    );
    process.exit(1);
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: [
        'https://www.googleapis.com/auth/identitytoolkit',
        'https://www.googleapis.com/auth/datastore',
        'https://www.googleapis.com/auth/cloud-platform',
      ].join(' '),
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(sa.private_key));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`OAuth2 token exchange failed (${tokenRes.status}): ${errText}`);
  }

  const tokenJson = await tokenRes.json();
  return tokenJson.access_token;
}

async function googleApiJson(url, token, method = 'GET', body = undefined) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'x-goog-user-project': PROJECT_ID,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!res.ok) {
    const msg = json?.error?.message || text || `HTTP ${res.status}`;
    throw new Error(`${method} ${url} -> ${res.status}: ${msg}`);
  }
  return json;
}

async function findExistingOwnerDocsInFirestore(token) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents:runQuery`;
  const results = await googleApiJson(url, token, 'POST', {
    structuredQuery: {
      from: [{ collectionId: 'admin_users' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'username' },
          op: 'EQUAL',
          value: { stringValue: USERNAME },
        },
      },
      limit: 5,
    },
  });

  return (results || [])
    .filter(r => r && r.document)
    .map(r => {
      const fields = r.document.fields || {};
      return {
        name: r.document.name,
        uid: fields.uid?.stringValue || r.document.name.split('/').pop(),
        email: (fields.email?.stringValue || '').toLowerCase(),
        role: fields.role?.stringValue || '',
        isActive: Boolean(fields.isActive?.booleanValue),
      };
    });
}

async function lookupAuthUserByEmail(token, email) {
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`;
  const res = await googleApiJson(url, token, 'POST', { email: [email] });
  return Array.isArray(res.users) && res.users.length > 0 ? res.users[0] : null;
}

async function createAuthUser(token, email, password) {
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts`;
  return googleApiJson(url, token, 'POST', {
    email,
    password,
    displayName: 'Platform Owner',
    emailVerified: true,
    disabled: false,
  });
}

async function updateAuthUserPassword(token, uid, password) {
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`;
  return googleApiJson(url, token, 'POST', {
    localId: uid,
    password,
    displayName: 'Platform Owner',
    emailVerified: true,
    disableUser: false,
  });
}

async function upsertAdminUserMetadata(token, uid, email, isNewRecord) {
  const docPath = `projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/admin_users/${uid}`;
  const url = `https://firestore.googleapis.com/v1/${docPath}`;
  const nowIso = new Date().toISOString();

  const fields = {
    uid: { stringValue: uid },
    username: { stringValue: USERNAME },
    email: { stringValue: email },
    name: { stringValue: 'Platform Owner' },
    role: { stringValue: 'superadmin' },
    isActive: { booleanValue: true },
    mustChangePassword: { booleanValue: true },
    provisionedBy: { stringValue: 'server_side_provisioning_script' },
    updatedAt: { timestampValue: nowIso },
  };
  if (isNewRecord) {
    fields.createdAt = { timestampValue: nowIso };
  }

  return googleApiJson(url, token, 'PATCH', { fields });
}

async function writeProvisionAuditLog(token, uid, email, action) {
  const logId = `aa_prov_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/admin_audit_logs/${logId}`;
  const nowIso = new Date().toISOString();

  return googleApiJson(url, token, 'PATCH', {
    fields: {
      id: { stringValue: logId },
      action: { stringValue: action },
      actorUid: { stringValue: uid },
      actorEmail: { stringValue: email },
      actorRole: { stringValue: 'superadmin' },
      details: {
        stringValue: `Trusted server provisioning for username=${USERNAME} (mustChangePassword=true)`,
      },
      timestampIso: { stringValue: nowIso },
      createdAt: { timestampValue: nowIso },
    },
  });
}

async function main() {
  console.log('🔐 KhataEasy Super Admin Server-Side Provisioning');
  console.log(`   Project ID : ${PROJECT_ID}`);
  console.log(`   Database   : ${DATABASE_ID}`);
  console.log(`   Username   : ${USERNAME}`);
  console.log(`   Auth Email : ${ownerEmail}`);
  console.log(`   Mode       : ${dryRun ? 'DRY RUN (no changes)' : allowResetTempPassword ? 'ROTATE TEMP PASSWORD' : 'INITIAL PROVISION'}`);
  console.log('');

  const token = await getGoogleAccessToken();

  // 1. Enforce unique `owner` username in Firestore `/admin_users`
  const existingOwners = await findExistingOwnerDocsInFirestore(token);
  const conflictingOwner = existingOwners.find(doc => doc.email !== ownerEmail);
  if (conflictingOwner) {
    console.error(
      `❌ Uniqueness violation: username "${USERNAME}" is already assigned to UID ${conflictingOwner.uid} (${conflictingOwner.email}). Refusing duplicate creation.`
    );
    process.exit(1);
  }

  const sameOwnerDoc = existingOwners.find(doc => doc.email === ownerEmail);
  if (sameOwnerDoc && !allowResetTempPassword) {
    console.error(
      `❌ Super Admin "${USERNAME}" (${sameOwnerDoc.uid}) is already provisioned. Pass --reset-temp-password only if you intentionally want to issue a new temporary password.`
    );
    process.exit(1);
  }

  if (dryRun) {
    console.log('✅ Dry run checks passed. Credentials valid and username "owner" uniqueness verified.');
    return;
  }

  // 2. Generate one-time CSPRNG temporary password (never saved to disk or Firestore)
  const tempPassword = generateSecureTemporaryPassword(20);

  // 3. Create or update user in Firebase Authentication
  let authUser = await lookupAuthUserByEmail(token, ownerEmail);
  let uid;
  let actionName;

  if (!authUser) {
    const created = await createAuthUser(token, ownerEmail, tempPassword);
    uid = created.localId;
    actionName = 'SUPER_ADMIN_PROVISIONED';
  } else {
    uid = authUser.localId;
    if (!allowResetTempPassword && sameOwnerDoc) {
      console.error('❌ Account already provisioned.');
      process.exit(1);
    }
    await updateAuthUserPassword(token, uid, tempPassword);
    actionName = sameOwnerDoc ? 'SUPER_ADMIN_TEMP_PASSWORD_ROTATED' : 'SUPER_ADMIN_PROVISIONED';
  }

  // 4. Write ONLY non-secret metadata to Firestore `/admin_users/{uid}`
  await upsertAdminUserMetadata(token, uid, ownerEmail, !sameOwnerDoc);
  await writeProvisionAuditLog(token, uid, ownerEmail, actionName);

  console.log('✅ Super Admin provisioned successfully in Firebase Auth + Firestore.');
  console.log('------------------------------------------------------------------');
  console.log(`   UID                : ${uid}`);
  console.log(`   Username           : ${USERNAME}`);
  console.log(`   Firebase Email     : ${ownerEmail}`);
  console.log(`   Role               : superadmin`);
  console.log(`   isActive           : true`);
  console.log(`   mustChangePassword : true`);
  console.log(`   Temporary Password : ${tempPassword}`);
  console.log('------------------------------------------------------------------');
  console.log('⚠️  IMPORTANT SECURITY INSTRUCTIONS:');
  console.log('   1. Copy this temporary password now — it is NOT saved anywhere and cannot be retrieved again.');
  console.log('   2. Sign in at https://khataeasy-admin.pages.dev (or https://admin.bsmofficial.in) using username "owner".');
  console.log('   3. You will be forced to set a new strong password before accessing the dashboard.');
  console.log('   4. Clear your terminal scrollback/history after saving the password securely.');
}

main().catch(err => {
  console.error('❌ Provisioning failed:', err?.message || err);
  process.exit(1);
});
