/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  Users,
  Store,
  Activity,
  Sliders,
  FileCheck,
  AlertCircle,
  Sparkles,
  LogOut,
  RefreshCw,
  BookOpen,
  UserCog,
  KeyRound,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  MailCheck,
  UserPlus,
  ArrowLeft,
} from 'lucide-react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  limit,
} from 'firebase/firestore';
import {
  auth,
  db,
  firebaseMetadata,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../services/firebase/config';
import { mapFirebaseAuthError } from '../services/auth/authService';
import {
  CloudCataloguePackage,
  listCloudCatalogueManifest,
  publishMasterCatalogueToFirestore,
} from '../services/catalogue/catalogueSync';
import { MASTER_CATEGORIES, MASTER_CATALOGUE_ITEMS } from '../data/masterCatalogue';
import { UserRole } from '../types';

type AdminRole = 'superadmin' | 'support_admin' | 'finance_admin' | 'operations_admin';

const ADMIN_ROLES: AdminRole[] = [
  'superadmin',
  'support_admin',
  'finance_admin',
  'operations_admin',
];

const SUPER_ADMIN_USERNAME = 'owner';
const AUTHORIZED_OWNER_EMAIL = 'akashraj8434@gmail.com';

const DEFAULT_ALLOWED_ADMIN_ORIGINS = [
  'https://khataeasy-admin.pages.dev',
  'https://admin.bsmofficial.in', // preserved for future custom-domain cutover
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function getAllowedAdminOrigins(): string[] {
  const extra = (import.meta.env.VITE_ALLOWED_ADMIN_ORIGINS || '')
    .split(',')
    .map((s: string) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_ADMIN_ORIGINS, ...extra]));
}

function isAuthorizedAdminOrigin(): boolean {
  if (typeof window === 'undefined') return true;
  const origin = window.location.origin.replace(/\/+$/, '');
  const hostname = window.location.hostname.toLowerCase();
  const allowlist = getAllowedAdminOrigins();

  if (allowlist.includes(origin)) return true;
  // Allow Cloudflare Pages preview deployments for khataeasy-admin (*.khataeasy-admin.pages.dev)
  if (/^https:\/\/[a-z0-9-]+\.khataeasy-admin\.pages\.dev$/i.test(origin)) return true;
  // Allow local dev & AI Studio preview URLs
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.run.app')) {
    return true;
  }
  return false;
}

function resolveAdminEmailInput(rawEmail: string): { email: string | null; error?: string } {
  const clean = rawEmail.trim().toLowerCase();
  if (!clean) {
    return { email: null, error: 'Enter your authorized Admin email address.' };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { email: clean };
  }
  return {
    email: null,
    error: 'Please enter a valid Admin email address (e.g. akashraj8434@gmail.com).',
  };
}

function validateStrongAdminPassword(newPwd: string, currentPwd?: string): string | null {
  if (newPwd.length < 12) return 'New password must be at least 12 characters long.';
  if (!/[A-Z]/.test(newPwd)) return 'Include at least 1 uppercase letter (A-Z).';
  if (!/[a-z]/.test(newPwd)) return 'Include at least 1 lowercase letter (a-z).';
  if (!/[0-9]/.test(newPwd)) return 'Include at least 1 number (0-9).';
  if (!/[^A-Za-z0-9]/.test(newPwd)) return 'Include at least 1 special character (e.g. !@#$%^&*).';
  if (currentPwd && newPwd === currentPwd) {
    return 'New password must be different from your temporary password.';
  }
  return null;
}

interface AdminUserRecord {
  uid: string;
  username?: string;
  email: string;
  name?: string;
  role: AdminRole;
  isActive: boolean;
  mustChangePassword?: boolean;
  passwordChangedAt?: any;
  createdAt?: any;
}

interface AdminVerificationResult {
  record: AdminUserRecord | null;
  denialReason?: string;
  needsRulesDeployment?: boolean;
}

interface FirestoreUserDoc {
  id: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  plan?: string;
  preferredMode?: string;
  usageScope?: string;
  language?: string;
  createdAt?: string;
}

interface FirestoreShopDoc {
  id: string;
  name?: string;
  ownerId?: string;
  category?: string;
  state?: string;
  city?: string;
  isGstEnabled?: boolean;
  createdAt?: string;
}

interface AdminAuditRecord {
  id: string;
  action: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  details: string;
  createdAt?: any;
  timestampIso?: string;
}

export const AdminApp: React.FC = () => {
  // Firebase Auth Session
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminUserRecord | null>(null);

  // Welcome / One-Time Owner Setup View
  const [authView, setAuthView] = useState<'login' | 'owner_setup'>('login');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Restricted One-Time Owner Setup Form (akashraj8434@gmail.com only)
  const [setupEmail, setSetupEmail] = useState(AUTHORIZED_OWNER_EMAIL);
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [showSetupPasswords, setShowSetupPasswords] = useState(false);

  // Auth race guards
  const isHandlingAuthFlowRef = useRef(false);
  const inflightVerifyRef = useRef<Map<string, Promise<AdminVerificationResult>>>(new Map());

  // Mandatory First-Login Password Change Gate
  const [currentTempPassword, setCurrentTempPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showChangePasswords, setShowChangePasswords] = useState(false);
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Navigation
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'users' | 'shops' | 'plans' | 'features' | 'roles' | 'rbac' | 'audit'
  >('dashboard');

  // Live Firestore Data
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'offline' | 'error'>('checking');
  const [usersList, setUsersList] = useState<FirestoreUserDoc[]>([]);
  const [shopsList, setShopsList] = useState<FirestoreShopDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditRecord[]>([]);
  const [catalogueManifest, setCatalogueManifest] = useState<CloudCataloguePackage[]>([]);
  const [adminUsersList, setAdminUsersList] = useState<AdminUserRecord[]>([]);
  const [isRefreshingData, setIsRefreshingData] = useState(false);
  const [dataNotice, setDataNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Remote Pricing Form State (Official ₹49/month & ₹399/year only)
  const [monthlyPriceInput, setMonthlyPriceInput] = useState('49');
  const [yearlyPriceInput, setYearlyPriceInput] = useState('399');
  const [actionFeedback, setActionFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Feature Flags & Announcement State
  const [voiceKhataEnabled, setVoiceKhataEnabled] = useState(true);
  const [gstBillingEnabled, setGstBillingEnabled] = useState(true);
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState(true);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementActive, setAnnouncementActive] = useState(false);
  const [isPublishingCatalogue, setIsPublishingCatalogue] = useState(false);

  // Add/Manage Admin Role Form (Super Admin only)
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('support_admin');

  const clearSensitiveDashboardState = () => {
    setUsersList([]);
    setShopsList([]);
    setAuditLogs([]);
    setCatalogueManifest([]);
    setAdminUsersList([]);
    setActionFeedback(null);
    setDataNotice(null);
    setActiveTab('dashboard');
  };

  const logAdminAction = async (
    actor: AdminUserRecord,
    action: string,
    details: string
  ) => {
    const id = `aa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      id,
      action,
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      details: details.slice(0, 300),
      timestampIso: new Date().toISOString(),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'admin_audit_logs', id), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admin_audit_logs/${id}`);
    }
  };

  /**
   * Server-verified Admin authorization check.
   * - Strictly requires verified email (`user.emailVerified === true`) so spoofing is impossible.
   * - Never stores passwords in Firestore (Firebase Auth manages credentials exclusively).
   * - One-time bootstrap metadata creation is restricted ONLY to verified AUTHORIZED_OWNER_EMAIL
   *   (`akashraj8434@gmail.com`) and enforced server-side by firestore.rules `isVerifiedBootstrapOwner()`,
   *   always initializing `mustChangePassword: true` for mandatory first-login password confirmation.
   */
  const verifyAdminAuthorization = (user: FirebaseUser): Promise<AdminVerificationResult> => {
    const existingPromise = inflightVerifyRef.current.get(user.uid);
    if (existingPromise) return existingPromise;

    const run = (async (): Promise<AdminVerificationResult> => {
      if (!user.emailVerified) {
        return {
          record: null,
          denialReason: `Email verification pending for ${user.email || user.uid}. Click the verification link first.`,
        };
      }

      // Force a fresh Firebase Auth ID token so Firestore rules observe email_verified == true
      try {
        await user.getIdToken(true);
      } catch {
        // Proceed with current token if offline refresh fails transiently
      }

      const adminRef = doc(db, 'admin_users', user.uid);
      try {
        const snap = await getDocFromServer(adminRef);
        if (snap.exists()) {
          const data = snap.data() as any;
          if (data?.isActive === true && ADMIN_ROLES.includes(data?.role)) {
            return {
              record: {
                uid: user.uid,
                username:
                  typeof data.username === 'string' && data.username.trim()
                    ? data.username.trim().toLowerCase()
                    : data.role === 'superadmin'
                    ? SUPER_ADMIN_USERNAME
                    : undefined,
                email: data.email || user.email || '',
                name: data.name || user.displayName || 'Admin',
                role: data.role as AdminRole,
                isActive: true,
                mustChangePassword: Boolean(data.mustChangePassword),
                passwordChangedAt: data.passwordChangedAt,
              },
            };
          }
          return {
            record: null,
            denialReason:
              data?.isActive === false
                ? `Access Denied (403): Admin account (${user.email || user.uid}) is deactivated.`
                : `Access Denied (403): Invalid admin role metadata for ${user.email || user.uid}.`,
          };
        }

        // One-time verified owner bootstrap (enforced server-side by firestore.rules isVerifiedBootstrapOwner)
        if (user.email?.toLowerCase() === AUTHORIZED_OWNER_EMAIL && user.emailVerified === true) {
          const metadataRecord: AdminUserRecord = {
            uid: user.uid,
            username: SUPER_ADMIN_USERNAME,
            email: AUTHORIZED_OWNER_EMAIL,
            name: user.displayName || 'Platform Owner',
            role: 'superadmin',
            isActive: true,
            mustChangePassword: true,
          };
          await setDoc(adminRef, {
            ...metadataRecord,
            provisionedBy: 'verified_owner_setup',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return { record: metadataRecord };
        }

        return {
          record: null,
          denialReason: `Access Denied (403): ${user.email || user.uid} is not authorized in /admin_users.`,
        };
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          if (user.email?.toLowerCase() === AUTHORIZED_OWNER_EMAIL && user.emailVerified === true) {
            return {
              record: null,
              needsRulesDeployment: true,
              denialReason:
                `Access Denied (403) from Firestore Security Rules on /admin_users/${user.uid}. Verified owner ${AUTHORIZED_OWNER_EMAIL} authenticated, so ensure the updated firestore.rules are deployed to Firestore database "${firebaseMetadata.databaseId}".`,
            };
          }
          return {
            record: null,
            denialReason: `Access Denied (403): ${user.email || user.uid} is not authorized in /admin_users.`,
          };
        }
        throw err;
      } finally {
        inflightVerifyRef.current.delete(user.uid);
      }
    })();

    inflightVerifyRef.current.set(user.uid, run);
    return run;
  };

  const loadLiveAdminData = async (verifiedAdmin: AdminUserRecord) => {
    setIsRefreshingData(true);
    setDataNotice(null);
    try {
      const conn = await testFirestoreConnection();
      setDbStatus(conn.status === 'connected' ? 'connected' : conn.status === 'offline' ? 'offline' : 'error');

      // 1. Users
      try {
        const usersSnap = await getDocs(query(collection(db, 'users'), limit(200)));
        setUsersList(usersSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
      } catch (err: any) {
        setDataNotice(err?.message || 'Unable to read /users collection (check deployed firestore.rules).');
      }

      // 2. Shops
      try {
        const shopsSnap = await getDocs(query(collection(db, 'shops'), limit(200)));
        setShopsList(shopsSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
      } catch {
        // handled via rules
      }

      // 3. Pricing Config
      try {
        const pricingSnap = await getDocFromServer(doc(db, 'admin_config', 'pricing'));
        if (pricingSnap.exists()) {
          const p = pricingSnap.data() as any;
          if (typeof p.monthlyRupees === 'number') setMonthlyPriceInput(String(p.monthlyRupees));
          if (typeof p.yearlyRupees === 'number') setYearlyPriceInput(String(p.yearlyRupees));
        }
      } catch {
        // non-fatal if doc doesn't exist yet
      }

      // 4. Feature Flags
      try {
        const featSnap = await getDocFromServer(doc(db, 'admin_config', 'features'));
        if (featSnap.exists()) {
          const f = featSnap.data() as any;
          if (typeof f.voiceKhataEnabled === 'boolean') setVoiceKhataEnabled(f.voiceKhataEnabled);
          if (typeof f.gstBillingEnabled === 'boolean') setGstBillingEnabled(f.gstBillingEnabled);
          if (typeof f.cloudSyncEnabled === 'boolean') setCloudSyncEnabled(f.cloudSyncEnabled);
        }
      } catch {
        // non-fatal
      }

      // 5. Announcement
      try {
        const annSnap = await getDocFromServer(doc(db, 'platform_announcements', 'active'));
        if (annSnap.exists()) {
          const a = annSnap.data() as any;
          setAnnouncementText(a.message || '');
          setAnnouncementActive(Boolean(a.isActive));
        }
      } catch {
        // non-fatal
      }

      // 6. Cloud Catalogue Manifest
      const manifest = await listCloudCatalogueManifest();
      setCatalogueManifest(manifest);

      // 7. Audit Logs
      try {
        const logsSnap = await getDocs(
          query(collection(db, 'admin_audit_logs'), orderBy('createdAt', 'desc'), limit(100))
        );
        setAuditLogs(logsSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) })));
      } catch {
        // non-fatal
      }

      // 8. Admin Users (for superadmin)
      if (verifiedAdmin.role === 'superadmin') {
        try {
          const adminsSnap = await getDocs(collection(db, 'admin_users'));
          setAdminUsersList(adminsSnap.docs.map(d => ({ uid: d.id, ...(d.data() as any) })));
        } catch {
          // non-fatal
        }
      }
    } finally {
      setIsRefreshingData(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async user => {
      if (isHandlingAuthFlowRef.current) {
        return;
      }
      if (!user) {
        setFbUser(null);
        setAdminRecord(null);
        clearSensitiveDashboardState();
        setAuthReady(true);
        return;
      }
      try {
        await user.reload();
        if (!user.emailVerified) {
          setNeedsEmailVerification(user.email?.toLowerCase() === AUTHORIZED_OWNER_EMAIL);
          setAuthError(
            `Email verification pending for ${user.email}. Click the verification link sent to your inbox, then sign in again.`
          );
          await signOut(auth);
          setFbUser(null);
          setAdminRecord(null);
          clearSensitiveDashboardState();
          return;
        }

        const verifyRes = await verifyAdminAuthorization(user);
        const verified = verifyRes.record;
        if (!verified) {
          setAuthError(
            verifyRes.denialReason ||
              `Access Denied (403): ${user.email || user.uid} is not authorized in /admin_users.`
          );
          await signOut(auth);
          setFbUser(null);
          setAdminRecord(null);
          clearSensitiveDashboardState();
        } else if (verified.mustChangePassword) {
          // Block dashboard data fetch until first-login password change is completed
          clearSensitiveDashboardState();
          setFbUser(user);
          setAdminRecord(verified);
          setAuthError(null);
          setNeedsEmailVerification(false);
        } else {
          setFbUser(user);
          setAdminRecord(verified);
          setAuthError(null);
          setNeedsEmailVerification(false);
          await loadLiveAdminData(verified);
        }
      } catch (err: any) {
        setAuthError(err?.message || 'Unable to verify Admin authorization against Firestore.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setNeedsEmailVerification(false);

    const resolved = resolveAdminEmailInput(adminEmail);
    if (!resolved.email) {
      setAuthError(resolved.error || 'Enter a valid Admin email address.');
      return;
    }

    setIsLoading(true);
    isHandlingAuthFlowRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, resolved.email, adminPassword);
      // Force fresh emailVerified check & ID token refresh in case owner just clicked Gmail verification link
      await cred.user.reload();

      if (!cred.user.emailVerified) {
        setNeedsEmailVerification(cred.user.email?.toLowerCase() === AUTHORIZED_OWNER_EMAIL);
        setAuthError(
          `Email not verified yet for ${cred.user.email}. Please click the verification link in your inbox before signing in.`
        );
        await signOut(auth);
        return;
      }

      const verifyRes = await verifyAdminAuthorization(cred.user);
      const verified = verifyRes.record;
      if (!verified) {
        await signOut(auth);
        setAuthError(
          verifyRes.denialReason ||
            'Access Denied (403): This Firebase account is not an active Admin in Firestore /admin_users.'
        );
        return;
      }

      setAdminPassword('');
      setFbUser(cred.user);
      setAdminRecord(verified);

      if (verified.mustChangePassword) {
        clearSensitiveDashboardState();
        try {
          await logAdminAction(
            verified,
            'ADMIN_FIRST_LOGIN_PENDING_PWD_CHANGE',
            `First verified login requires mandatory password change (${verified.email})`
          );
        } catch (auditErr) {
          console.warn('[AdminApp] Non-fatal audit write warning:', auditErr);
        }
      } else {
        try {
          await logAdminAction(
            verified,
            'ADMIN_LOGIN',
            `Authenticated via Email/Password (${verified.role})`
          );
        } catch (auditErr) {
          console.warn('[AdminApp] Non-fatal audit write warning:', auditErr);
        }
        await loadLiveAdminData(verified);
      }
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      isHandlingAuthFlowRef.current = false;
      setIsLoading(false);
    }
  };

  const handleOwnerOneTimeSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setNeedsEmailVerification(false);

    const cleanEmail = setupEmail.trim().toLowerCase();
    // Strictly enforce authorized owner email only — public registration is disabled
    if (cleanEmail !== AUTHORIZED_OWNER_EMAIL) {
      setAuthError(
        `Public registration is disabled. One-time setup is strictly restricted to ${AUTHORIZED_OWNER_EMAIL}.`
      );
      return;
    }

    const policyError = validateStrongAdminPassword(setupPassword);
    if (policyError) {
      setAuthError(policyError);
      return;
    }

    if (setupPassword !== setupConfirmPassword) {
      setAuthError('Password and Confirm Password do not match.');
      return;
    }

    setIsLoading(true);
    isHandlingAuthFlowRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, AUTHORIZED_OWNER_EMAIL, setupPassword);
      await updateProfile(cred.user, { displayName: 'Platform Owner' });
      await sendEmailVerification(cred.user);
      await signOut(auth);

      // Scrub passwords immediately and return to clean Welcome Login view
      setSetupPassword('');
      setSetupConfirmPassword('');
      setAdminEmail(AUTHORIZED_OWNER_EMAIL);
      setAdminPassword('');
      setAuthView('login');
      setNeedsEmailVerification(true);
      setAuthInfo(
        `Owner Firebase account created for ${AUTHORIZED_OWNER_EMAIL}. Check your Gmail inbox, click the verification link, and then Sign In below.`
      );
    } catch (err: any) {
      if (err?.code === 'auth/email-already-in-use') {
        setAuthError(
          `Owner account (${AUTHORIZED_OWNER_EMAIL}) is already registered in Firebase Auth. Use the Login screen or Reset Password.`
        );
      } else {
        setAuthError(mapFirebaseAuthError(err));
      }
    } finally {
      isHandlingAuthFlowRef.current = false;
      setIsLoading(false);
    }
  };

  const handleResendOwnerVerification = async () => {
    setAuthError(null);
    setAuthInfo(null);
    const resolved = resolveAdminEmailInput(adminEmail);
    if (!resolved.email || resolved.email !== AUTHORIZED_OWNER_EMAIL || !adminPassword) {
      setAuthError(
        `Enter ${AUTHORIZED_OWNER_EMAIL} and your password above, then click Resend Verification Email.`
      );
      return;
    }
    setIsLoading(true);
    isHandlingAuthFlowRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, resolved.email, adminPassword);
      await cred.user.reload();
      if (cred.user.emailVerified) {
        setAuthInfo('Your email is already verified! Click Sign In now.');
      } else {
        await sendEmailVerification(cred.user);
        setAuthInfo(`Verification email re-sent to ${AUTHORIZED_OWNER_EMAIL}.`);
      }
      await signOut(auth);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      isHandlingAuthFlowRef.current = false;
      setIsLoading(false);
    }
  };

  const handleMandatoryPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError(null);

    if (!fbUser || !adminRecord || !auth.currentUser || !auth.currentUser.email) {
      setPasswordChangeError('Active Firebase session expired. Please sign in again.');
      return;
    }

    if (!currentTempPassword) {
      setPasswordChangeError('Enter your current password to verify your identity.');
      return;
    }

    const policyError = validateStrongAdminPassword(newAdminPassword, currentTempPassword);
    if (policyError) {
      setPasswordChangeError(policyError);
      return;
    }

    if (newAdminPassword !== confirmAdminPassword) {
      setPasswordChangeError('New password and confirmation password do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      // Fresh re-authentication via Firebase Email/Password before updating password
      const credential = EmailAuthProvider.credential(
        auth.currentUser.email,
        currentTempPassword
      );
      await reauthenticateWithCredential(auth.currentUser, credential);

      // 1. Update password in Firebase Auth (never stored in Firestore)
      await updatePassword(auth.currentUser, newAdminPassword);

      // 2. Clear mustChangePassword metadata flag in Firestore /admin_users/{uid}
      await updateDoc(doc(db, 'admin_users', fbUser.uid), {
        mustChangePassword: false,
        passwordChangedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const unlockedAdmin: AdminUserRecord = {
        ...adminRecord,
        mustChangePassword: false,
      };

      try {
        await logAdminAction(
          unlockedAdmin,
          'ADMIN_INITIAL_PASSWORD_CHANGED',
          `Mandatory first-login password change completed for ${unlockedAdmin.email}`
        );
      } catch (auditErr) {
        console.warn('[AdminApp] Non-fatal audit write warning:', auditErr);
      }

      // Scrub sensitive password state immediately
      setCurrentTempPassword('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setPasswordChangeError(null);
      setAdminRecord(unlockedAdmin);

      await loadLiveAdminData(unlockedAdmin);
    } catch (err: any) {
      setPasswordChangeError(mapFirebaseAuthError(err));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    setAuthError(null);
    setAuthInfo(null);
    const resolved = resolveAdminEmailInput(adminEmail);
    if (!resolved.email) {
      setAuthError(
        resolved.error || 'Enter your Admin email above to receive a Firebase password reset link.'
      );
      return;
    }
    try {
      await sendPasswordResetEmail(auth, resolved.email);
      setAuthInfo(
        `Password reset email sent to ${resolved.email}. Check your inbox and spam folder.`
      );
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  const handleLogout = async () => {
    if (adminRecord && !adminRecord.mustChangePassword) {
      try {
        await logAdminAction(adminRecord, 'ADMIN_LOGOUT', 'Signed out of Admin Console');
      } catch {
        // non-fatal
      }
    }
    await signOut(auth);
    setAdminRecord(null);
    setFbUser(null);
    setAdminPassword('');
    setCurrentTempPassword('');
    setNewAdminPassword('');
    setConfirmAdminPassword('');
    setPasswordChangeError(null);
    clearSensitiveDashboardState();
  };

  const canManageFinance =
    adminRecord?.role === 'superadmin' || adminRecord?.role === 'finance_admin';
  const canManageOperations =
    adminRecord?.role === 'superadmin' || adminRecord?.role === 'operations_admin';
  const isSuperAdmin = adminRecord?.role === 'superadmin';

  const handleSavePrices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminRecord || !canManageFinance) {
      setActionFeedback({
        type: 'err',
        text: 'Permission Denied: Only Super Admin and Finance Admin can modify pricing.',
      });
      return;
    }
    const m = Math.max(1, parseInt(monthlyPriceInput, 10) || 49);
    const y = Math.max(1, parseInt(yearlyPriceInput, 10) || 399);

    try {
      await setDoc(doc(db, 'admin_config', 'pricing'), {
        monthlyRupees: m,
        yearlyRupees: y,
        updatedBy: adminRecord.uid,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        adminRecord,
        'PLAN_PRICE_UPDATED',
        `Updated monthly=₹${m}, yearly=₹${y}`
      );
      setActionFeedback({ type: 'ok', text: `Saved ₹${m}/mo and ₹${y}/yr to Firestore /admin_config/pricing.` });
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to update pricing.' });
    }
  };

  const handleSaveFeatureFlags = async () => {
    if (!adminRecord || !canManageOperations) {
      setActionFeedback({
        type: 'err',
        text: 'Permission Denied: Only Super Admin and Operations Admin can modify feature flags.',
      });
      return;
    }
    try {
      await setDoc(doc(db, 'admin_config', 'features'), {
        voiceKhataEnabled,
        gstBillingEnabled,
        cloudSyncEnabled,
        updatedBy: adminRecord.uid,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        adminRecord,
        'FEATURE_FLAGS_UPDATED',
        `voice=${voiceKhataEnabled}, gst=${gstBillingEnabled}, sync=${cloudSyncEnabled}`
      );
      setActionFeedback({ type: 'ok', text: 'Feature flags saved to Firestore /admin_config/features.' });
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to save feature flags.' });
    }
  };

  const handlePublishAnnouncement = async (activeState: boolean) => {
    if (!adminRecord || !canManageOperations) {
      setActionFeedback({
        type: 'err',
        text: 'Permission Denied: Only Super Admin and Operations Admin can publish announcements.',
      });
      return;
    }
    try {
      await setDoc(doc(db, 'platform_announcements', 'active'), {
        message: announcementText.trim().slice(0, 240),
        isActive: activeState && Boolean(announcementText.trim()),
        updatedBy: adminRecord.uid,
        updatedAt: serverTimestamp(),
      });
      setAnnouncementActive(activeState && Boolean(announcementText.trim()));
      await logAdminAction(
        adminRecord,
        activeState ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_CLEARED',
        announcementText.trim().slice(0, 140) || 'Cleared banner'
      );
      setActionFeedback({
        type: 'ok',
        text: activeState ? 'Announcement published to Firestore.' : 'Announcement banner cleared.',
      });
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to publish announcement.' });
    }
  };

  const handlePublishCatalogue = async () => {
    if (!adminRecord || !canManageOperations) {
      setActionFeedback({
        type: 'err',
        text: 'Permission Denied: Only Super Admin and Operations Admin can publish catalogue packs.',
      });
      return;
    }
    setIsPublishingCatalogue(true);
    try {
      const res = await publishMasterCatalogueToFirestore(adminRecord.uid);
      await logAdminAction(
        adminRecord,
        'MASTER_CATALOGUE_PUBLISHED',
        `Published ${res.publishedCount} categories (${res.totalItems} items) to /catalogue_packages`
      );
      setActionFeedback({
        type: 'ok',
        text: `Published ${res.publishedCount} categories (${res.totalItems} items) to Firestore /catalogue_packages.`,
      });
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to publish catalogue.' });
    } finally {
      setIsPublishingCatalogue(false);
    }
  };

  const handleGrantAdminRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminRecord || !isSuperAdmin) {
      setActionFeedback({ type: 'err', text: 'Only Super Admin can assign admin roles.' });
      return;
    }
    const uid = newAdminUid.trim();
    const username = newAdminUsername.trim().toLowerCase();
    const email = newAdminEmail.trim().toLowerCase();
    if (!uid || !email.includes('@')) {
      setActionFeedback({ type: 'err', text: 'Valid Firebase UID and email are required.' });
      return;
    }
    if (!/^[a-z0-9_]{3,32}$/.test(username)) {
      setActionFeedback({
        type: 'err',
        text: 'Username must be 3-32 lowercase characters (a-z, 0-9, underscore).',
      });
      return;
    }
    const existingWithUsername = adminUsersList.find(
      a => a.username?.toLowerCase() === username && a.uid !== uid
    );
    if (username === SUPER_ADMIN_USERNAME || existingWithUsername) {
      setActionFeedback({
        type: 'err',
        text: `Username "${username}" is reserved or already assigned to another admin account.`,
      });
      return;
    }
    try {
      const targetRef = doc(db, 'admin_users', uid);
      const existingTarget = await getDocFromServer(targetRef);
      if (existingTarget.exists()) {
        setActionFeedback({
          type: 'err',
          text: `Existing admin record found for UID ${uid} (role=${existingTarget.data()?.role}). Existing users/roles cannot be overwritten.`,
        });
        return;
      }

      await setDoc(targetRef, {
        uid,
        username,
        email,
        role: newAdminRole,
        isActive: true,
        mustChangePassword: true,
        grantedBy: adminRecord.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        adminRecord,
        'ADMIN_ROLE_GRANTED',
        `Assigned ${newAdminRole} to ${username} (${email} / ${uid})`
      );
      setActionFeedback({ type: 'ok', text: `Granted ${newAdminRole} to ${username} (${email}).` });
      setNewAdminUid('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to grant admin role.' });
    }
  };

  const handleToggleAdminActive = async (target: AdminUserRecord) => {
    if (!adminRecord || !isSuperAdmin || target.uid === adminRecord.uid) return;
    try {
      await updateDoc(doc(db, 'admin_users', target.uid), {
        isActive: !target.isActive,
        updatedBy: adminRecord.uid,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(
        adminRecord,
        target.isActive ? 'ADMIN_REVOKED' : 'ADMIN_REACTIVATED',
        `${target.email} (${target.uid})`
      );
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to update admin status.' });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center text-xs font-mono">
        Verifying Firebase Admin session...
      </div>
    );
  }

  // ORIGIN GATE — Allow https://khataeasy-admin.pages.dev (+ previews & preserved admin.bsmofficial.in)
  if (!isAuthorizedAdminOrigin()) {
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-3xl p-6 sm:p-8 border border-rose-800 shadow-2xl space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-white">Unauthorized Admin Origin</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Origin <span className="font-mono text-rose-300">{currentOrigin}</span> is not in the
            allowed Admin origins list. Access the console via{' '}
            <span className="font-mono text-purple-300">https://khataeasy-admin.pages.dev</span>.
          </p>
        </div>
      </div>
    );
  }

  // AUTH GATE 1 — Email/Password Welcome Screen + Restricted One-Time Owner Setup
  if (!fbUser || !adminRecord) {
    const activeHost =
      typeof window !== 'undefined' ? window.location.hostname : 'khataeasy-admin.pages.dev';
    const setupChecks = [
      { label: 'At least 12 characters', ok: setupPassword.length >= 12 },
      {
        label: 'Uppercase & lowercase letters (A-Z, a-z)',
        ok: /[A-Z]/.test(setupPassword) && /[a-z]/.test(setupPassword),
      },
      { label: 'At least 1 number (0-9)', ok: /[0-9]/.test(setupPassword) },
      { label: 'At least 1 special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(setupPassword) },
      {
        label: 'Confirm password matches',
        ok: Boolean(setupPassword) && setupPassword === setupConfirmPassword,
      },
    ];

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
              {authView === 'owner_setup' ? (
                <UserPlus className="w-7 h-7" />
              ) : (
                <ShieldAlert className="w-7 h-7" />
              )}
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">
              {authView === 'owner_setup' ? 'One-Time Owner Setup' : 'KhataEasy Admin Console'}
            </h1>
            <p className="text-xs text-slate-400">
              {authView === 'owner_setup' ? (
                <>
                  Strictly restricted to authorized owner email{' '}
                  <span className="font-mono text-purple-300">{AUTHORIZED_OWNER_EMAIL}</span>. Public
                  registration is disabled.
                </>
              ) : (
                <>
                  Restricted Admin access on{' '}
                  <span className="font-mono text-purple-400">{activeHost}</span>. Public
                  registration is disabled.
                </>
              )}
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authInfo && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-800 text-emerald-300 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{authInfo}</span>
            </div>
          )}

          {authView === 'login' ? (
            <>
              <form onSubmit={handleAdminEmailLogin} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Admin Email</label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={adminEmail}
                    onChange={e => setAdminEmail(e.target.value)}
                    placeholder={AUTHORIZED_OWNER_EMAIL}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-300">Password</label>
                    <button
                      type="button"
                      onClick={handleAdminPasswordReset}
                      className="text-[11px] font-bold text-purple-400 hover:underline flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Reset Password</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={adminPassword}
                      onChange={e => setAdminPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-rose-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(v => !v)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs shadow-lg shadow-rose-900/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>{isLoading ? 'Verifying with Firebase...' : 'Login to Admin Console'}</span>
                </button>
              </form>

              {needsEmailVerification && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleResendOwnerVerification}
                  className="w-full py-2.5 rounded-xl bg-amber-950/60 hover:bg-amber-900/60 border border-amber-700/70 text-amber-200 font-bold text-xs flex items-center justify-center gap-2"
                >
                  <MailCheck className="w-4 h-4" />
                  <span>Resend Verification Email</span>
                </button>
              )}

              <div className="pt-2 border-t border-slate-800 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthInfo(null);
                    setSetupEmail(AUTHORIZED_OWNER_EMAIL);
                    setAuthView('owner_setup');
                  }}
                  className="text-xs font-bold text-purple-400 hover:text-purple-300 hover:underline inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>First-Time Owner Setup (Authorized Owner Only)</span>
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleOwnerOneTimeSetup} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Authorized Owner Email</label>
                <input
                  type="email"
                  autoComplete="email"
                  value={setupEmail}
                  onChange={e => setSetupEmail(e.target.value)}
                  placeholder={AUTHORIZED_OWNER_EMAIL}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => setShowSetupPasswords(v => !v)}
                    className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    {showSetupPasswords ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>{showSetupPasswords ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showSetupPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={setupPassword}
                  onChange={e => setSetupPassword(e.target.value)}
                  placeholder="Min 12 characters with mixed types"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Confirm Password</label>
                <input
                  type={showSetupPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={setupConfirmPassword}
                  onChange={e => setSetupConfirmPassword(e.target.value)}
                  placeholder="Re-enter owner password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                {setupChecks.map(item => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-2 text-[11px] ${
                      item.ok ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-rose-600 hover:from-purple-700 hover:to-rose-700 text-white font-bold text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isLoading ? 'Creating Owner Account...' : 'Create Owner Account'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthInfo(null);
                  setSetupPassword('');
                  setSetupConfirmPassword('');
                  setAuthView('login');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-800 text-[10px] text-slate-500 text-center space-y-1">
            <div>Firebase Auth Email/Password · Project: {firebaseMetadata.projectId}</div>
            <div>Zero password stored in Firestore · Public signup disabled</div>
          </div>
        </div>
      </div>
    );
  }

  // AUTH GATE 2 — Mandatory First-Login Password Change Screen
  // Admin Dashboard and all sensitive Firestore reads remain completely blocked until completed.
  if (adminRecord.mustChangePassword) {
    const checks = [
      { label: 'At least 12 characters', ok: newAdminPassword.length >= 12 },
      {
        label: 'Uppercase & lowercase letters (A-Z, a-z)',
        ok: /[A-Z]/.test(newAdminPassword) && /[a-z]/.test(newAdminPassword),
      },
      { label: 'At least 1 number (0-9)', ok: /[0-9]/.test(newAdminPassword) },
      {
        label: 'At least 1 special character (!@#$...)',
        ok: /[^A-Za-z0-9]/.test(newAdminPassword),
      },
      {
        label: 'Different from current/initial password',
        ok: Boolean(newAdminPassword) && newAdminPassword !== currentTempPassword,
      },
      {
        label: 'Confirmation matches',
        ok: Boolean(newAdminPassword) && newAdminPassword === confirmAdminPassword,
      },
    ];

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-3xl p-6 sm:p-8 border border-amber-700/60 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center mx-auto">
              <KeyRound className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">
              Mandatory Password Change
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Signed in as{' '}
              <span className="font-mono text-amber-300 font-bold">{adminRecord.email}</span> (
              <span className="uppercase font-bold text-rose-300">{adminRecord.role}</span>).
              <br />
              Admin Dashboard &amp; sensitive controls are blocked until you set a fresh login password.
            </p>
          </div>

          {passwordChangeError && (
            <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-800 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{passwordChangeError}</span>
            </div>
          )}

          <form onSubmit={handleMandatoryPasswordChange} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Current Password</label>
              <input
                type={showChangePasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentTempPassword}
                onChange={e => setCurrentTempPassword(e.target.value)}
                placeholder="Enter your current sign-in password"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-300">New Strong Password</label>
                <button
                  type="button"
                  onClick={() => setShowChangePasswords(v => !v)}
                  className="text-[11px] font-bold text-slate-400 hover:text-white flex items-center gap-1"
                >
                  {showChangePasswords ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>{showChangePasswords ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                type={showChangePasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newAdminPassword}
                onChange={e => setNewAdminPassword(e.target.value)}
                placeholder="Min 12 characters with mixed types"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Confirm New Password</label>
              <input
                type={showChangePasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmAdminPassword}
                onChange={e => setConfirmAdminPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              {checks.map(item => (
                <div
                  key={item.label}
                  className={`flex items-center gap-2 text-[11px] ${
                    item.ok ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={isChangingPassword}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-slate-950 font-black text-xs shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isChangingPassword
                  ? 'Updating Password in Firebase Auth...'
                  : 'Save New Password & Unlock Console'}
              </span>
            </button>
          </form>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold text-xs flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const paidUsersCount = usersList.filter(
    u => u.plan === 'premium_monthly' || u.plan === 'premium_yearly'
  ).length;
  const shopUsersCount = usersList.filter(u => u.usageScope !== 'personal').length;

  const filteredUsers = usersList.filter(u => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').includes(q) ||
      u.id.toLowerCase().includes(q)
    );
  });

  const filteredShops = shopsList.filter(s => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (s.name || '').toLowerCase().includes(q) ||
      (s.category || '').toLowerCase().includes(q) ||
      (s.city || '').toLowerCase().includes(q) ||
      (s.ownerId || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Admin Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-extrabold text-base text-white">KhataEasy Admin Console</h1>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-900/80 text-rose-300 border border-rose-700">
                {adminRecord.role.replace('_', ' ')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              {typeof window !== 'undefined' ? window.location.hostname : 'khataeasy-admin.pages.dev'} · Project: {firebaseMetadata.projectId}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadLiveAdminData(adminRecord)}
            disabled={isRefreshingData}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingData ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh Live Data</span>
          </button>
          <span className="text-xs text-slate-400 hidden md:inline font-mono">
            {adminRecord.username ? `@${adminRecord.username} · ` : ''}
            {adminRecord.email}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-xs font-bold text-rose-100 flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Admin Navigation Bar */}
      <nav className="border-b border-slate-800 bg-slate-900/50 px-4 sm:px-8 py-2 flex items-center gap-2 overflow-x-auto text-xs">
        {[
          { id: 'dashboard' as const, label: 'Live KPIs', icon: Activity },
          { id: 'users' as const, label: `Users (${usersList.length})`, icon: Users },
          { id: 'shops' as const, label: `Shops (${shopsList.length})`, icon: Store },
          { id: 'plans' as const, label: 'Subscription Pricing', icon: Sliders },
          { id: 'features' as const, label: 'Flags, Broadcast & Catalogue', icon: Sparkles },
          ...(isSuperAdmin ? [{ id: 'roles' as const, label: 'Admin Roles', icon: UserCog }] : []),
          { id: 'rbac' as const, label: 'RBAC & Security', icon: ShieldAlert },
          { id: 'audit' as const, label: 'Admin Audit Trail', icon: FileCheck },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setActionFeedback(null);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                isActive ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-5">
        {dataNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-950/60 border border-amber-800 text-amber-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{dataNotice}</span>
          </div>
        )}

        {actionFeedback && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              actionFeedback.type === 'ok'
                ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
                : 'bg-rose-950/70 border-rose-700 text-rose-200'
            }`}
          >
            {actionFeedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </div>
        )}

        {/* TAB: Dashboard KPIs (Real Firestore Totals Only) */}
        {activeTab === 'dashboard' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  Registered Users
                </span>
                <div className="text-2xl font-black text-white mt-1">{usersList.length}</div>
                <div className="text-[10px] text-slate-400 mt-1">
                  {shopUsersCount} Shop · {usersList.length - shopUsersCount} Personal
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  Registered Shops
                </span>
                <div className="text-2xl font-black text-purple-400 mt-1">{shopsList.length}</div>
                <div className="text-[10px] text-slate-400 mt-1">Live Firestore /shops count</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  Paid Subscribers
                </span>
                <div className="text-2xl font-black text-emerald-400 mt-1">{paidUsersCount}</div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Plans: Free, ₹{monthlyPriceInput}/mo, ₹{yearlyPriceInput}/yr
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <span className="text-[11px] font-bold text-slate-400 uppercase block">
                  Cloud Catalogue Packs
                </span>
                <div className="text-2xl font-black text-amber-400 mt-1">
                  {catalogueManifest.length}/{MASTER_CATEGORIES.length}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  {MASTER_CATALOGUE_ITEMS.length} bundled items
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
              <div className="font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-purple-400" />
                <span>Connected Firebase Environment</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-300 font-mono text-[11px]">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-500">Project ID</div>
                  <div className="font-bold text-white">{firebaseMetadata.projectId}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-500">Firestore DB</div>
                  <div className="font-bold text-white truncate">{firebaseMetadata.databaseId}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-500">Server Reachability</div>
                  <div className="font-bold text-emerald-400 uppercase">{dbStatus}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: Users Directory */}
        {activeTab === 'users' && (
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">Firestore Registered Users</h2>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search name, email, phone, UID..."
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white w-full sm:w-64"
              />
            </div>

            {filteredUsers.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No registered user records found in Firestore /users yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Contact</th>
                      <th className="py-2 pr-3">Mode</th>
                      <th className="py-2 pr-3">Plan</th>
                      <th className="py-2">Lang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredUsers.map(u => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-white">{u.name || 'Unnamed'}</div>
                          <div className="text-[10px] font-mono text-slate-500">{u.id}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">
                          <div>{u.email || '-'}</div>
                          <div className="text-[11px] text-slate-400">{u.phoneNumber || '-'}</div>
                        </td>
                        <td className="py-2.5 pr-3 uppercase text-[11px] font-bold text-purple-300">
                          {u.usageScope || u.preferredMode || 'shop'}
                        </td>
                        <td className="py-2.5 pr-3 text-emerald-300 font-bold">
                          {u.plan || 'free'}
                        </td>
                        <td className="py-2.5 uppercase text-slate-400">{u.language || 'en'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: Shops Directory */}
        {activeTab === 'shops' && (
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">Registered Merchant Shops</h2>
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search shop name, category, city..."
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white w-full sm:w-64"
              />
            </div>

            {filteredShops.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No shops registered in Firestore /shops yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {filteredShops.map(s => (
                  <div key={s.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{s.name || 'Unnamed Shop'}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-800">
                        {s.category || 'General'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {[s.city, s.state].filter(Boolean).join(', ') || 'Location not specified'}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      Owner UID: {s.ownerId} · GST: {s.isGstEnabled ? 'Enabled' : 'No'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: Subscription Pricing */}
        {activeTab === 'plans' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 max-w-xl">
            <div>
              <h2 className="text-base font-bold text-white">Subscription Pricing Configuration</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Official consumer tiers synced with Firestore <span className="font-mono">/admin_config/pricing</span>: Free Forever (₹0), ₹{monthlyPriceInput}/month, and ₹{yearlyPriceInput}/year.
              </p>
            </div>

            {!canManageFinance && (
              <div className="p-3 rounded-xl bg-amber-950 border border-amber-800 text-amber-200 text-xs">
                Read-only view: Only <strong>Super Admin</strong> and <strong>Finance Admin</strong> can edit pricing.
              </div>
            )}

            <form onSubmit={handleSavePrices} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Premium Monthly Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  disabled={!canManageFinance}
                  value={monthlyPriceInput}
                  onChange={e => setMonthlyPriceInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Premium Yearly Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  disabled={!canManageFinance}
                  value={yearlyPriceInput}
                  onChange={e => setYearlyPriceInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold disabled:opacity-60"
                />
              </div>

              {canManageFinance && (
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors cursor-pointer"
                >
                  Save &amp; Publish to Firestore
                </button>
              )}
            </form>
          </div>
        )}

        {/* TAB: Feature Flags, Announcements & Cloud Catalogue */}
        {activeTab === 'features' && (
          <div className="space-y-6 max-w-2xl">
            {/* Master Catalogue Publish */}
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-purple-400" />
                    <span>Master Catalogue Cloud Sync (/catalogue_packages)</span>
                  </h2>
                  <p className="text-slate-400 mt-0.5">
                    Publishes {MASTER_CATEGORIES.length} merchant categories ({MASTER_CATALOGUE_ITEMS.length} items) to Firestore for on-demand mobile sync without overwriting shopkeeper prices.
                  </p>
                </div>
              </div>
              <div className="text-[11px] text-slate-300">
                Currently in Firestore: <strong>{catalogueManifest.length}</strong> / {MASTER_CATEGORIES.length} categories
              </div>
              {canManageOperations && (
                <button
                  type="button"
                  disabled={isPublishingCatalogue}
                  onClick={handlePublishCatalogue}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors disabled:opacity-60"
                >
                  {isPublishingCatalogue ? 'Publishing Categories...' : 'Publish Master Catalogue to Firestore'}
                </button>
              )}
            </div>

            {/* Announcements */}
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
              <h2 className="text-base font-bold text-white">Platform Announcement Banner</h2>
              <p className="text-slate-400">
                Saved to <span className="font-mono">/platform_announcements/active</span> ({announcementActive ? 'CURRENTLY ACTIVE' : 'INACTIVE'}).
              </p>
              <input
                type="text"
                disabled={!canManageOperations}
                value={announcementText}
                onChange={e => setAnnouncementText(e.target.value)}
                placeholder="Enter notice shown to active KhataEasy users..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white disabled:opacity-60"
              />
              {canManageOperations && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handlePublishAnnouncement(true)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                  >
                    Publish Active Banner
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePublishAnnouncement(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
                  >
                    Deactivate Banner
                  </button>
                </div>
              )}
            </div>

            {/* Feature Flags */}
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
              <h2 className="text-base font-bold text-white">Remote Feature Flags (/admin_config/features)</h2>
              <div className="space-y-2">
                {[
                  {
                    label: 'Voice Khata Engine',
                    desc: 'Rule-based multilingual speech recognition',
                    value: voiceKhataEnabled,
                    toggle: () => setVoiceKhataEnabled(v => !v),
                  },
                  {
                    label: 'GST POS Invoicing',
                    desc: 'Bill creation and automatic stock deductions',
                    value: gstBillingEnabled,
                    toggle: () => setGstBillingEnabled(v => !v),
                  },
                  {
                    label: 'Cloud Backup Sync',
                    desc: 'Firestore sync outbox for Paid subscribers',
                    value: cloudSyncEnabled,
                    toggle: () => setCloudSyncEnabled(v => !v),
                  },
                ].map(item => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800"
                  >
                    <div>
                      <div className="font-bold text-white">{item.label}</div>
                      <div className="text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!canManageOperations}
                      onClick={item.toggle}
                      className={`px-3 py-1 rounded-full font-bold ${
                        item.value
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {item.value ? 'ENABLED' : 'DISABLED'}
                    </button>
                  </div>
                ))}
              </div>
              {canManageOperations && (
                <button
                  type="button"
                  onClick={handleSaveFeatureFlags}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold"
                >
                  Save Feature Flags
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB: Admin Staff Roles (Super Admin only) */}
        {activeTab === 'roles' && isSuperAdmin && (
          <div className="space-y-5 max-w-2xl">
            <form
              onSubmit={handleGrantAdminRole}
              className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs"
            >
              <h2 className="text-base font-bold text-white">Authorize New Admin Staff (/admin_users)</h2>
              <p className="text-slate-400">
                User must first exist in Firebase Authentication. Paste their Firebase Auth UID and select their RBAC role.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={newAdminUid}
                  onChange={e => setNewAdminUid(e.target.value)}
                  placeholder="Firebase Auth UID"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                />
                <input
                  type="text"
                  required
                  value={newAdminUsername}
                  onChange={e => setNewAdminUsername(e.target.value)}
                  placeholder="unique_username"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={e => setNewAdminEmail(e.target.value)}
                  placeholder="operator@bsmofficial.in"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newAdminRole}
                  onChange={e => setNewAdminRole(e.target.value as AdminRole)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  <option value="support_admin">Support Admin (Read-only)</option>
                  <option value="finance_admin">Finance Admin (Pricing &amp; Plans)</option>
                  <option value="operations_admin">Operations Admin (Flags, Announcements, Catalogue)</option>
                  <option value="superadmin">Super Admin (Full Control)</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold"
                >
                  Save Admin Role
                </button>
              </div>
            </form>

            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5 text-xs">
              <h3 className="font-bold text-white">Authorized /admin_users Records</h3>
              {adminUsersList.map(a => (
                <div
                  key={a.uid}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      {a.username && (
                        <span className="font-mono text-purple-300">@{a.username}</span>
                      )}
                      <span>{a.email}</span>
                      {a.mustChangePassword && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-700">
                          Temp Password Pending
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      UID: {a.uid} · Role: {a.role}
                    </div>
                  </div>
                  {a.uid !== adminRecord.uid ? (
                    <button
                      type="button"
                      onClick={() => handleToggleAdminActive(a)}
                      className={`px-3 py-1 rounded-lg font-bold ${
                        a.isActive ? 'bg-rose-900/70 text-rose-200' : 'bg-emerald-900/70 text-emerald-200'
                      }`}
                    >
                      {a.isActive ? 'Revoke' : 'Reactivate'}
                    </button>
                  ) : (
                    <span className="text-[10px] text-emerald-400 font-bold">Current Session</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: RBAC Matrix */}
        {activeTab === 'rbac' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
            <div>
              <h2 className="text-base font-bold text-white">Zero-Trust Admin Access Architecture</h2>
              <p className="text-slate-400 mt-0.5">
                Enforced via Firebase Authentication + Firestore <span className="font-mono">/admin_users/{'{uid}'}</span> + <span className="font-mono">firestore.rules</span> (not browser storage).
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  role: 'superadmin',
                  scope: 'Full governance, admin role delegation (/admin_users), pricing, catalogue, and announcements.',
                },
                {
                  role: 'finance_admin',
                  scope: 'Manage subscription pricing (/admin_config/pricing) and view user/shop summaries.',
                },
                {
                  role: 'operations_admin',
                  scope: 'Manage feature flags, announcements, and Master Catalogue sync (/catalogue_packages).',
                },
                {
                  role: 'support_admin',
                  scope: 'Read-only inspection of registered users, shops, and admin audit logs.',
                },
              ].map(item => (
                <div key={item.role} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="font-bold text-purple-300 uppercase text-[11px]">{item.role}</div>
                  <div className="text-slate-300 mt-1">{item.scope}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: Admin Audit Trail */}
        {activeTab === 'audit' && (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white">Admin Audit Trail (/admin_audit_logs)</h2>
            {auditLogs.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                No admin audit events recorded in Firestore yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-800 font-mono text-xs max-h-96 overflow-y-auto">
                {auditLogs.map(log => (
                  <div key={log.id} className="py-2.5 flex items-start justify-between gap-4">
                    <div>
                      <span className="text-purple-400 font-bold">[{log.action}]</span>{' '}
                      <span className="text-slate-300">{log.details}</span>
                      <div className="text-[10px] text-slate-500">
                        Actor: {log.actorEmail} ({log.actorRole})
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {(log.timestampIso || '').slice(0, 19).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
