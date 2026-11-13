/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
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

const BOOTSTRAP_OWNER_EMAIL = 'akashraj8434@gmail.com';

interface AdminUserRecord {
  uid: string;
  email: string;
  name?: string;
  role: AdminRole;
  isActive: boolean;
  createdAt?: any;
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

  // Login Form
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('support_admin');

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

  const verifyAdminAuthorization = async (user: FirebaseUser): Promise<AdminUserRecord | null> => {
    const adminRef = doc(db, 'admin_users', user.uid);
    try {
      const snap = await getDocFromServer(adminRef);
      if (snap.exists()) {
        const data = snap.data() as any;
        if (data?.isActive === true && ADMIN_ROLES.includes(data?.role)) {
          return {
            uid: user.uid,
            email: data.email || user.email || '',
            name: data.name || user.displayName || 'Admin',
            role: data.role as AdminRole,
            isActive: true,
          };
        }
      }

      // Bootstrap verified owner record cleanly if logging in for first time
      if (
        user.email?.toLowerCase() === BOOTSTRAP_OWNER_EMAIL &&
        user.emailVerified === true
      ) {
        const bootstrapDoc: AdminUserRecord = {
          uid: user.uid,
          email: user.email,
          name: user.displayName || 'Platform Owner',
          role: 'superadmin',
          isActive: true,
        };
        await setDoc(adminRef, {
          ...bootstrapDoc,
          createdAt: serverTimestamp(),
        });
        return bootstrapDoc;
      }

      return null;
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        return null;
      }
      throw err;
    }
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
      if (!user) {
        setFbUser(null);
        setAdminRecord(null);
        setAuthReady(true);
        return;
      }
      try {
        const verified = await verifyAdminAuthorization(user);
        if (!verified) {
          setAuthError(
            `Access Denied (403): ${user.email || user.uid} is not authorized in /admin_users.`
          );
          await signOut(auth);
          setFbUser(null);
          setAdminRecord(null);
        } else {
          setFbUser(user);
          setAdminRecord(verified);
          setAuthError(null);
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
    setIsLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, adminEmail.trim(), adminPassword);
      const verified = await verifyAdminAuthorization(cred.user);
      if (!verified) {
        await signOut(auth);
        setAuthError(
          'Access Denied (403): This Firebase account does not have an active role in Firestore /admin_users.'
        );
        return;
      }
      setAdminRecord(verified);
      await logAdminAction(verified, 'ADMIN_LOGIN', `Authenticated via Email (${verified.role})`);
      await loadLiveAdminData(verified);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthError(null);
    setAuthInfo(null);
    setIsLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const verified = await verifyAdminAuthorization(cred.user);
      if (!verified) {
        await signOut(auth);
        setAuthError(
          `Access Denied (403): ${cred.user.email} is not registered as an Admin in Firestore /admin_users.`
        );
        return;
      }
      setAdminRecord(verified);
      await logAdminAction(verified, 'ADMIN_LOGIN', `Authenticated via Google (${verified.role})`);
      await loadLiveAdminData(verified);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    setAuthError(null);
    setAuthInfo(null);
    if (!adminEmail.includes('@')) {
      setAuthError('Enter your Admin email above to receive a password reset link.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, adminEmail.trim());
      setAuthInfo(`Password reset email sent to ${adminEmail.trim()}.`);
    } catch (err: any) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  const handleLogout = async () => {
    if (adminRecord) {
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
    const email = newAdminEmail.trim().toLowerCase();
    if (!uid || !email.includes('@')) {
      setActionFeedback({ type: 'err', text: 'Valid Firebase UID and email are required.' });
      return;
    }
    try {
      await setDoc(doc(db, 'admin_users', uid), {
        uid,
        email,
        role: newAdminRole,
        isActive: true,
        grantedBy: adminRecord.uid,
        createdAt: serverTimestamp(),
      });
      await logAdminAction(adminRecord, 'ADMIN_ROLE_GRANTED', `Assigned ${newAdminRole} to ${email} (${uid})`);
      setActionFeedback({ type: 'ok', text: `Granted ${newAdminRole} to ${email}.` });
      setNewAdminUid('');
      setNewAdminEmail('');
      await loadLiveAdminData(adminRecord);
    } catch (err: any) {
      setActionFeedback({ type: 'err', text: err?.message || 'Failed to grant admin role.' });
    }
  };

  const handleToggleAdminActive = async (target: AdminUserRecord) => {
    if (!adminRecord || !isSuperAdmin || target.uid === adminRecord.uid) return;
    try {
      await setDoc(
        doc(db, 'admin_users', target.uid),
        {
          ...target,
          isActive: !target.isActive,
          updatedBy: adminRecord.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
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

  // AUTH GATE — Zero client whitelist, requires real Firebase Auth + /admin_users verification
  if (!fbUser || !adminRecord) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">KhataEasy Admin Console</h1>
            <p className="text-xs text-slate-400">
              Restricted to verified platform operators on{' '}
              <span className="font-mono text-purple-400">admin.bsmofficial.in</span>. Public registration is disabled.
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

          <button
            type="button"
            disabled={isLoading}
            onClick={handleAdminGoogleLogin}
            className="w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-purple-700" />
            <span>Sign In with Authorized Google Account</span>
          </button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold">
              <span className="bg-slate-900 px-2 text-slate-500">Or Admin Email</span>
            </div>
          </div>

          <form onSubmit={handleAdminEmailLogin} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Admin Email</label>
              <input
                type="email"
                value={adminEmail}
                onChange={e => setAdminEmail(e.target.value)}
                placeholder="operator@bsmofficial.in"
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
                  <span>Reset</span>
                </button>
              </div>
              <input
                type="password"
                value={adminPassword}
                onChange={e => setAdminPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-xs shadow-lg shadow-rose-900/30 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>{isLoading ? 'Verifying with Firebase...' : 'Sign In with Email'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800 text-[10px] text-slate-500 text-center space-y-1">
            <div>Firebase Project: {firebaseMetadata.projectId}</div>
            <div>Server verification via /admin_users + Firestore Security Rules</div>
          </div>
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
              admin.bsmofficial.in · Project: {firebaseMetadata.projectId}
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
          <span className="text-xs text-slate-400 hidden md:inline">{adminRecord.email}</span>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newAdminUid}
                  onChange={e => setNewAdminUid(e.target.value)}
                  placeholder="Firebase Auth UID"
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
                    <div className="font-bold text-white">{a.email}</div>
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
