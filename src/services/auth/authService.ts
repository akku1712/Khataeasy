/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  User as FirebaseUser,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  EmailAuthProvider,
  linkWithCredential,
  linkWithPhoneNumber,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  setDoc,
  updateDoc,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import { StorageService } from '../storage';
import { AppMode, LanguageCode, PlanType, Shop, UsageScope, UserProfile } from '../../types';

export interface RegistrationPayload {
  fullName: string;
  mobileNumber: string; // 10-digit Indian number
  email?: string;
  password?: string;
  language: LanguageCode;
  usageScope: UsageScope;
  acceptedTerms: boolean;
  // Optional Shop fields (required only if usageScope is 'shop' | 'both')
  shopName?: string;
  primaryCategory?: string;
  additionalCategories?: string[];
  state?: string;
  city?: string;
  address?: string;
  pinCode?: string;
  gstNumber?: string;
}

const AUTH_STORAGE_KEYS = {
  SESSION_ID: 'khata_auth_session_id',
  IS_GUEST: 'khata_auth_is_guest',
  ACTIVE_REMOTE_SESSION: 'khata_auth_remote_session_id',
};

function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (raw.startsWith('+')) return raw;
  return `+91${digits}`;
}

export function mapFirebaseAuthError(error: any): string {
  const code = error?.code || '';
  const msg = error?.message || 'Authentication failed';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please Sign In or reset your password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters (8+ recommended).';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please verify your credentials or use Forgot Password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before retrying.';
    case 'auth/invalid-phone-number':
      return 'Invalid Indian mobile number format. Enter a valid 10-digit number.';
    case 'auth/invalid-verification-code':
      return 'Invalid 6-digit OTP entered. Please check the SMS and try again.';
    case 'auth/code-expired':
      return 'OTP expired. Please request a new verification code.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not yet enabled in Firebase Console (Authentication -> Sign-in method).';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window closed before completion.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by the browser. Allow popups for this site and retry.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet allowlisted in Firebase Authentication -> Settings -> Authorized domains (add khataeasy-admin.pages.dev / bsmofficial.in).';
    case 'auth/network-request-failed':
      return 'Network unavailable. Check your internet connection and retry.';
    case 'auth/credential-already-in-use':
      return 'This phone or email is already linked to another KhataEasy account.';
    default:
      return msg;
  }
}

class AuthService {
  private static instance: AuthService;
  private currentSessionId: string;
  private isGuest: boolean = true;
  private recaptchaVerifier: RecaptchaVerifier | null = null;
  private sessionUnsubscribe: Unsubscribe | null = null;

  private constructor() {
    let sid = localStorage.getItem(AUTH_STORAGE_KEYS.SESSION_ID);
    if (!sid) {
      sid = 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
      localStorage.setItem(AUTH_STORAGE_KEYS.SESSION_ID, sid);
    }
    this.currentSessionId = sid;
    this.isGuest = localStorage.getItem(AUTH_STORAGE_KEYS.IS_GUEST) !== 'false';
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  public getSessionId(): string {
    return this.currentSessionId;
  }

  public getCurrentFirebaseUser(): FirebaseUser | null {
    return auth.currentUser;
  }

  public isGuestMode(): boolean {
    return !auth.currentUser || this.isGuest;
  }

  public setGuestMode(isGuest: boolean): void {
    this.isGuest = isGuest;
    localStorage.setItem(AUTH_STORAGE_KEYS.IS_GUEST, isGuest ? 'true' : 'false');
  }

  public checkSessionValidity(): { isValid: boolean; reason?: string } {
    const remoteSession = localStorage.getItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION);
    if (auth.currentUser && remoteSession && remoteSession !== this.currentSessionId) {
      return {
        isValid: false,
        reason:
          'Account logged in from another mobile device. Local pending changes remain preserved on this device.',
      };
    }
    return { isValid: true };
  }

  public registerNewDeviceSession(): string {
    const newSid = 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
    this.currentSessionId = newSid;
    localStorage.setItem(AUTH_STORAGE_KEYS.SESSION_ID, newSid);
    localStorage.setItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION, newSid);
    this.setGuestMode(false);
    return newSid;
  }

  /**
   * Subscribes to Firebase Auth state changes and active single-device session status.
   */
  public observeAuthState(
    onProfileSynced: (profile: UserProfile | null, sessionValid: boolean) => void
  ): () => void {
    const unsubscribeAuth = onAuthStateChanged(auth, async fbUser => {
      if (this.sessionUnsubscribe) {
        this.sessionUnsubscribe();
        this.sessionUnsubscribe = null;
      }

      if (!fbUser) {
        this.setGuestMode(true);
        onProfileSynced(null, true);
        return;
      }

      this.setGuestMode(false);
      const storage = StorageService.getInstance();

      // Sync profile from Firestore /users/{uid}
      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const snap = await getDocFromServer(userRef);
        if (snap.exists()) {
          const data = snap.data() as any;
          if (data.activeSessionId) {
            localStorage.setItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION, data.activeSessionId);
          }
          const updated = storage.bindFirebaseUser(fbUser.uid, {
            name: data.name || fbUser.displayName || storage.getUser().name,
            phoneNumber: data.phoneNumber || fbUser.phoneNumber || storage.getUser().phoneNumber,
            email: data.email || fbUser.email || '',
            emailVerified: fbUser.emailVerified,
            phoneVerified: Boolean(fbUser.phoneNumber || data.phoneVerified),
            language: data.language || storage.getUser().language,
            preferredMode: data.preferredMode || storage.getUser().preferredMode,
            usageScope: data.usageScope || 'shop',
            plan: (data.plan as PlanType) || 'free',
            hasCloudPlus: data.plan === 'premium_monthly' || data.plan === 'premium_yearly',
            hasCompletedOnboarding: Boolean(data.hasCompletedOnboarding ?? true),
            activeShopId: data.activeShopId || storage.getActiveShop().id,
            activeSessionId: data.activeSessionId,
          });
          onProfileSynced(updated, this.checkSessionValidity().isValid);
        } else {
          onProfileSynced(storage.getUser(), true);
        }

        // Watch activeSessionId changes from other devices
        this.sessionUnsubscribe = onSnapshot(
          userRef,
          docSnap => {
            const remoteData = docSnap.data() as any;
            if (remoteData?.activeSessionId) {
              localStorage.setItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION, remoteData.activeSessionId);
              const validity = this.checkSessionValidity();
              if (!validity.isValid) {
                onProfileSynced(StorageService.getInstance().getUser(), false);
              }
            }
          },
          error => {
            console.warn('[AuthService] Session listener warning:', error?.message);
          }
        );
      } catch (err) {
        console.warn('[AuthService] Could not fetch Firestore user profile (offline/rules):', err);
        onProfileSynced(storage.getUser(), true);
      }
    });

    return () => {
      unsubscribeAuth();
      if (this.sessionUnsubscribe) {
        this.sessionUnsubscribe();
        this.sessionUnsubscribe = null;
      }
    };
  }

  private async persistUserAndShopToFirestore(
    fbUser: FirebaseUser,
    payload: Partial<RegistrationPayload>,
    sessionId: string
  ): Promise<UserProfile> {
    const storage = StorageService.getInstance();
    const existingLocal = storage.getUser();
    const preferredMode: AppMode =
      payload.usageScope === 'personal' ? 'personal' : 'shop';
    const nowIso = new Date().toISOString();

    const userDocRef = doc(db, 'users', fbUser.uid);
    let existingRemote: any = null;
    try {
      const snap = await getDocFromServer(userDocRef);
      if (snap.exists()) existingRemote = snap.data();
    } catch {
      // ignore if first time / offline
    }

    const shopId =
      existingRemote?.activeShopId ||
      (storage.getActiveShop().id !== 'shop_default'
        ? storage.getActiveShop().id
        : `shop_${fbUser.uid.slice(0, 8)}_${Date.now()}`);

    const cleanPhone =
      payload.mobileNumber?.replace(/\D/g, '') ||
      fbUser.phoneNumber?.replace('+91', '') ||
      existingRemote?.phoneNumber ||
      existingLocal.phoneNumber ||
      '';

    const userDocData = {
      id: fbUser.uid,
      name: payload.fullName?.trim() || fbUser.displayName || existingRemote?.name || 'User',
      phoneNumber: cleanPhone,
      email: (payload.email || fbUser.email || existingRemote?.email || '').slice(0, 120),
      emailVerified: fbUser.emailVerified,
      phoneVerified: Boolean(fbUser.phoneNumber || existingRemote?.phoneVerified),
      language: payload.language || existingRemote?.language || existingLocal.language || 'en',
      preferredMode: existingRemote?.preferredMode || preferredMode,
      usageScope: payload.usageScope || existingRemote?.usageScope || 'shop',
      role: existingRemote?.role || 'owner',
      plan: existingRemote?.plan || 'free',
      activeShopId: shopId,
      activeSessionId: sessionId,
      hasCompletedOnboarding: true,
      acceptedTermsAt: payload.acceptedTerms ? nowIso : existingRemote?.acceptedTermsAt || nowIso,
      createdAt: existingRemote?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      if (!existingRemote) {
        await setDoc(userDocRef, userDocData);
      } else {
        await updateDoc(userDocRef, {
          name: userDocData.name,
          language: userDocData.language,
          preferredMode: userDocData.preferredMode,
          usageScope: userDocData.usageScope,
          activeShopId: userDocData.activeShopId,
          activeSessionId: sessionId,
          hasCompletedOnboarding: true,
          updatedAt: nowIso,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${fbUser.uid}`);
    }

    // Create shop document in Firestore if usage scope includes Shop & shop name provided
    let initialShopData: Partial<Shop> | undefined;
    if (
      (payload.usageScope === 'shop' || payload.usageScope === 'both') &&
      payload.shopName?.trim()
    ) {
      const shopPayload: Shop = {
        id: shopId,
        name: payload.shopName.trim().slice(0, 100),
        ownerId: fbUser.uid,
        category: payload.primaryCategory || 'Kirana / General Store',
        additionalCategories: payload.additionalCategories || [],
        phoneNumber: cleanPhone,
        address: (payload.address || '').slice(0, 200),
        state: payload.state || '',
        city: payload.city || '',
        pinCode: payload.pinCode || '',
        gstNumber: payload.gstNumber || '',
        isGstEnabled: Boolean(payload.gstNumber?.trim()),
        currency: 'INR',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      initialShopData = shopPayload;
      try {
        await setDoc(doc(db, 'shops', shopId), shopPayload, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `shops/${shopId}`);
      }
    }

    return storage.bindFirebaseUser(
      fbUser.uid,
      {
        name: userDocData.name,
        phoneNumber: userDocData.phoneNumber,
        email: userDocData.email,
        emailVerified: fbUser.emailVerified,
        phoneVerified: userDocData.phoneVerified,
        authProvider: fbUser.phoneNumber ? 'phone' : 'email',
        language: userDocData.language as LanguageCode,
        preferredMode: userDocData.preferredMode as AppMode,
        usageScope: userDocData.usageScope as UsageScope,
        plan: userDocData.plan as PlanType,
        hasCloudPlus:
          userDocData.plan === 'premium_monthly' || userDocData.plan === 'premium_yearly',
        activeShopId: shopId,
        activeSessionId: sessionId,
        hasCompletedOnboarding: true,
        acceptedTermsAt: userDocData.acceptedTermsAt,
      },
      initialShopData
    );
  }

  // --- Email + Password Registration ---
  public async registerWithEmail(payload: RegistrationPayload): Promise<{
    user: UserProfile;
    verificationEmailSent: boolean;
  }> {
    if (!payload.email || !payload.password) {
      throw new Error('Email and password are required for email registration.');
    }
    const cred = await createUserWithEmailAndPassword(
      auth,
      payload.email.trim(),
      payload.password
    );
    await updateProfile(cred.user, { displayName: payload.fullName.trim() });

    let verificationEmailSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationEmailSent = true;
    } catch {
      verificationEmailSent = false;
    }

    const sid = this.registerNewDeviceSession();
    const profile = await this.persistUserAndShopToFirestore(cred.user, payload, sid);
    return { user: profile, verificationEmailSent };
  }

  // --- Email + Password Login ---
  public async loginWithEmail(email: string, password: string): Promise<UserProfile> {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const sid = this.registerNewDeviceSession();
    return this.persistUserAndShopToFirestore(cred.user, {}, sid);
  }

  // --- Email Verification Helpers ---
  public async resendEmailVerification(): Promise<void> {
    if (!auth.currentUser) throw new Error('No active user signed in.');
    await sendEmailVerification(auth.currentUser);
  }

  public async refreshCurrentAuthUser(): Promise<{ emailVerified: boolean; phoneNumber: string | null }> {
    if (!auth.currentUser) throw new Error('No active user signed in.');
    await auth.currentUser.reload();
    StorageService.getInstance().updateUser({
      emailVerified: auth.currentUser.emailVerified,
      phoneVerified: Boolean(auth.currentUser.phoneNumber),
    });
    return {
      emailVerified: auth.currentUser.emailVerified,
      phoneNumber: auth.currentUser.phoneNumber,
    };
  }

  // --- Forgot Password ---
  public async sendPasswordReset(email: string): Promise<void> {
    if (!email || !email.includes('@')) {
      throw new Error('Enter a valid email address.');
    }
    await sendPasswordResetEmail(auth, email.trim());
  }

  // --- Google Sign-In ---
  public async loginWithGoogle(optionalRegistration?: Partial<RegistrationPayload>): Promise<UserProfile> {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const sid = this.registerNewDeviceSession();
    return this.persistUserAndShopToFirestore(
      cred.user,
      {
        fullName: optionalRegistration?.fullName || cred.user.displayName || 'Shopkeeper',
        email: cred.user.email || '',
        ...optionalRegistration,
      },
      sid
    );
  }

  // --- Real Firebase Phone OTP (+91 Default) ---
  public setupRecaptcha(containerId: string): RecaptchaVerifier {
    if (this.recaptchaVerifier) {
      try {
        this.recaptchaVerifier.clear();
      } catch {
        // ignore clear failure
      }
      this.recaptchaVerifier = null;
    }
    this.recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
    });
    return this.recaptchaVerifier;
  }

  public async sendPhoneOtp(
    mobileNumber: string,
    recaptchaContainerId: string
  ): Promise<ConfirmationResult> {
    const e164 = normalizeIndianPhone(mobileNumber);
    const verifier = this.setupRecaptcha(recaptchaContainerId);
    if (auth.currentUser && !auth.currentUser.phoneNumber) {
      // Link phone to currently signed-in account under same UID
      return linkWithPhoneNumber(auth.currentUser, e164, verifier);
    }
    return signInWithPhoneNumber(auth, e164, verifier);
  }

  public async confirmPhoneOtp(
    confirmationResult: ConfirmationResult,
    otpCode: string,
    registrationPayload?: Partial<RegistrationPayload>
  ): Promise<UserProfile> {
    const cred = await confirmationResult.confirm(otpCode.trim());
    const sid = this.registerNewDeviceSession();
    return this.persistUserAndShopToFirestore(
      cred.user,
      {
        mobileNumber: cred.user.phoneNumber || registrationPayload?.mobileNumber || '',
        ...registrationPayload,
      },
      sid
    );
  }

  // --- Safe Account Linking (Email/Password onto existing Phone/Google UID) ---
  public async linkEmailPasswordToCurrentUser(email: string, password: string): Promise<void> {
    if (!auth.currentUser) throw new Error('Sign in first before linking an email.');
    const credential = EmailAuthProvider.credential(email.trim(), password);
    await linkWithCredential(auth.currentUser, credential);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch {
      // non-fatal
    }
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      email: email.trim(),
      emailVerified: auth.currentUser.emailVerified,
      updatedAt: new Date().toISOString(),
    });
    StorageService.getInstance().updateUser({
      email: email.trim(),
      emailVerified: auth.currentUser.emailVerified,
    });
  }

  // --- Claim Single Active Device Session ---
  public async reclaimActiveDeviceSession(): Promise<string> {
    const newSid = this.registerNewDeviceSession();
    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          activeSessionId: newSid,
          updatedAt: new Date().toISOString(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
      }
    }
    return newSid;
  }

  // --- Logout (Preserves local SQLite records) ---
  public async signOutAndPreserveLocal(): Promise<UserProfile> {
    if (this.sessionUnsubscribe) {
      this.sessionUnsubscribe();
      this.sessionUnsubscribe = null;
    }
    try {
      await signOut(auth);
    } catch {
      // ignore if already signed out
    }
    this.setGuestMode(true);
    return StorageService.getInstance().logoutPreserveLocalData();
  }
}

export const authService = AuthService.getInstance();
