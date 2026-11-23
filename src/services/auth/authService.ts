/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { apiRequest, isBackendConfigured } from '../api/cloudflareClient';
import { StorageService } from '../storage';
import { AppMode, LanguageCode, PlanType, Shop, UsageScope, UserProfile } from '../../types';

export interface RegistrationPayload {
  fullName: string;
  mobileNumber: string;
  email: string;
  password: string;
  language: LanguageCode;
  usageScope: UsageScope;
  acceptedTerms: boolean;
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
  AUTH_TOKEN: 'khata_auth_bearer_token',
  IS_GUEST: 'khata_auth_is_guest',
  ACTIVE_REMOTE_SESSION: 'khata_auth_remote_session_id',
};

type AuthListener = (profile: UserProfile | null, sessionValid: boolean) => void;

class AuthService {
  private static instance: AuthService;
  private currentSessionId: string;
  private isGuest: boolean = true;
  private listeners = new Set<AuthListener>();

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

  private notify(profile: UserProfile | null, sessionValid: boolean): void {
    this.listeners.forEach(cb => cb(profile, sessionValid));
  }

  public getSessionId(): string {
    return this.currentSessionId;
  }

  public getAuthToken(): string | null {
    return localStorage.getItem(AUTH_STORAGE_KEYS.AUTH_TOKEN);
  }

  public isAuthenticated(): boolean {
    const user = StorageService.getInstance().getUser();
    if (!isBackendConfigured()) {
      return !user.isGuest && !this.isGuest;
    }
    return Boolean(this.getAuthToken()) && !user.isGuest;
  }

  public isGuestMode(): boolean {
    return !this.isAuthenticated();
  }

  public setGuestMode(isGuest: boolean): void {
    this.isGuest = isGuest;
    localStorage.setItem(AUTH_STORAGE_KEYS.IS_GUEST, isGuest ? 'true' : 'false');
  }

  public checkSessionValidity(): { isValid: boolean; reason?: string } {
    const remoteSession = localStorage.getItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION);
    if (this.isAuthenticated() && remoteSession && remoteSession !== this.currentSessionId) {
      return {
        isValid: false,
        reason:
          'Account logged in from another device. Local offline transactions remain safely preserved on this device.',
      };
    }
    return { isValid: true };
  }

  public registerNewDeviceSession(remoteSid?: string): string {
    const newSid = remoteSid || 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
    this.currentSessionId = newSid;
    localStorage.setItem(AUTH_STORAGE_KEYS.SESSION_ID, newSid);
    localStorage.setItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION, newSid);
    this.setGuestMode(false);
    return newSid;
  }

  /**
   * Checks session state on startup using Cloudflare Worker `/api/auth/me` when configured,
   * or cleanly resolves local state in AI Studio Frontend Preview Mode.
   */
  public observeAuthState(onProfileSynced: AuthListener): () => void {
    this.listeners.add(onProfileSynced);

    const hydrate = async () => {
      const storage = StorageService.getInstance();
      const currentUser = storage.getUser();
      const token = this.getAuthToken();

      if (!isBackendConfigured() || !token) {
        if (currentUser.isGuest) {
          this.setGuestMode(true);
          onProfileSynced(null, true);
        } else {
          this.setGuestMode(false);
          onProfileSynced(currentUser, this.checkSessionValidity().isValid);
        }
        return;
      }

      try {
        const res = await apiRequest<{ user: any; sessionValid: boolean }>('/api/auth/me', { token });
        if (res.user?.active_session_id) {
          localStorage.setItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION, res.user.active_session_id);
        }
        const bound = storage.bindAuthenticatedUser(res.user.id, {
          name: res.user.name,
          phoneNumber: res.user.phone_number || '',
          email: res.user.email,
          emailVerified: Boolean(res.user.email_verified),
          language: (res.user.language as LanguageCode) || currentUser.language,
          preferredMode: (res.user.preferred_mode as AppMode) || currentUser.preferredMode,
          usageScope: (res.user.usage_scope as UsageScope) || 'shop',
          plan: (res.user.plan as PlanType) || 'free',
          hasCloudPlus: res.user.plan === 'premium_monthly' || res.user.plan === 'premium_yearly',
          hasCompletedOnboarding: true,
          activeShopId: res.user.active_shop_id || storage.getActiveShop().id,
          activeSessionId: res.user.active_session_id,
          authProvider: 'email',
        });
        this.setGuestMode(false);
        onProfileSynced(bound, res.sessionValid);
      } catch {
        // Never fail startup if offline; keep local profile accessible
        onProfileSynced(currentUser.isGuest ? null : currentUser, true);
      }
    };

    hydrate();

    return () => {
      this.listeners.delete(onProfileSynced);
    };
  }

  public async registerWithEmail(payload: RegistrationPayload): Promise<{
    user: UserProfile;
    verificationEmailSent: boolean;
  }> {
    if (!payload.email || !payload.password) {
      throw new Error('Email and password are required.');
    }
    const storage = StorageService.getInstance();
    const preferredMode: AppMode = payload.usageScope === 'personal' ? 'personal' : 'shop';
    const initialShop: Partial<Shop> | undefined =
      payload.usageScope !== 'personal' && payload.shopName?.trim()
        ? {
            name: payload.shopName.trim(),
            category: payload.primaryCategory || 'Kirana / General Store',
            additionalCategories: payload.additionalCategories,
            phoneNumber: payload.mobileNumber,
            address: payload.address || '',
            state: payload.state,
            city: payload.city,
            pinCode: payload.pinCode,
            gstNumber: payload.gstNumber,
          }
        : undefined;

    if (!isBackendConfigured()) {
      // Frontend Preview Mode: simulated account binding with no backend required
      const previewId = `usr_preview_${Date.now()}`;
      const sid = this.registerNewDeviceSession();
      const bound = storage.bindAuthenticatedUser(
        previewId,
        {
          name: payload.fullName.trim(),
          phoneNumber: payload.mobileNumber,
          email: payload.email.trim().toLowerCase(),
          emailVerified: true,
          authProvider: 'preview',
          language: payload.language,
          preferredMode,
          usageScope: payload.usageScope,
          plan: 'free',
          hasCloudPlus: false,
          activeSessionId: sid,
          hasCompletedOnboarding: true,
          acceptedTermsAt: new Date().toISOString(),
        },
        initialShop
      );
      this.notify(bound, true);
      return { user: bound, verificationEmailSent: false };
    }

    const res = await apiRequest<{ user: any; token: string; verificationEmailSent: boolean }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    });
    localStorage.setItem(AUTH_STORAGE_KEYS.AUTH_TOKEN, res.token);
    const sid = this.registerNewDeviceSession(res.user.active_session_id);
    const bound = storage.bindAuthenticatedUser(
      res.user.id,
      {
        name: res.user.name,
        phoneNumber: res.user.phone_number || payload.mobileNumber,
        email: res.user.email,
        emailVerified: Boolean(res.user.email_verified),
        authProvider: 'email',
        language: (res.user.language as LanguageCode) || payload.language,
        preferredMode,
        usageScope: payload.usageScope,
        plan: (res.user.plan as PlanType) || 'free',
        hasCloudPlus: false,
        activeShopId: res.user.active_shop_id,
        activeSessionId: sid,
        hasCompletedOnboarding: true,
        acceptedTermsAt: new Date().toISOString(),
      },
      initialShop
    );
    this.notify(bound, true);
    return { user: bound, verificationEmailSent: res.verificationEmailSent };
  }

  public async loginWithEmail(email: string, password: string): Promise<UserProfile> {
    const cleanEmail = email.trim().toLowerCase();
    const storage = StorageService.getInstance();

    if (!isBackendConfigured()) {
      const previewId = `usr_preview_${cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 12) || 'user'}`;
      const sid = this.registerNewDeviceSession();
      const bound = storage.bindAuthenticatedUser(previewId, {
        name: storage.getUser().name || cleanEmail.split('@')[0],
        email: cleanEmail,
        emailVerified: true,
        authProvider: 'preview',
        activeSessionId: sid,
        hasCompletedOnboarding: true,
      });
      this.notify(bound, true);
      return bound;
    }

    const res = await apiRequest<{ user: any; token: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: cleanEmail, password },
    });
    localStorage.setItem(AUTH_STORAGE_KEYS.AUTH_TOKEN, res.token);
    const sid = this.registerNewDeviceSession(res.user.active_session_id);
    const bound = storage.bindAuthenticatedUser(res.user.id, {
      name: res.user.name,
      phoneNumber: res.user.phone_number || '',
      email: res.user.email,
      emailVerified: Boolean(res.user.email_verified),
      authProvider: 'email',
      language: (res.user.language as LanguageCode) || storage.getUser().language,
      preferredMode: (res.user.preferred_mode as AppMode) || storage.getUser().preferredMode,
      usageScope: (res.user.usage_scope as UsageScope) || 'shop',
      plan: (res.user.plan as PlanType) || 'free',
      hasCloudPlus: res.user.plan === 'premium_monthly' || res.user.plan === 'premium_yearly',
      activeShopId: res.user.active_shop_id,
      activeSessionId: sid,
      hasCompletedOnboarding: true,
    });
    this.notify(bound, true);
    return bound;
  }

  public async sendPasswordReset(email: string): Promise<string> {
    if (!email || !email.includes('@')) {
      throw new Error('Enter a valid email address.');
    }
    if (!isBackendConfigured()) {
      return `Preview Mode: Password reset flow simulated for ${email.trim()}. Connect Cloudflare Workers API in production to send live emails.`;
    }
    const res = await apiRequest<{ message?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: email.trim().toLowerCase() },
    });
    return res.message || `Password reset link requested for ${email.trim()}.`;
  }

  public async reclaimActiveDeviceSession(): Promise<string> {
    const newSid = this.registerNewDeviceSession();
    const token = this.getAuthToken();
    if (isBackendConfigured() && token) {
      await apiRequest('/api/auth/reclaim-session', { method: 'POST', token });
    }
    return newSid;
  }

  public async signOutAndPreserveLocal(): Promise<UserProfile> {
    const token = this.getAuthToken();
    if (isBackendConfigured() && token) {
      await apiRequest('/api/auth/logout', { method: 'POST', token }).catch(() => {});
    }
    localStorage.removeItem(AUTH_STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(AUTH_STORAGE_KEYS.ACTIVE_REMOTE_SESSION);
    this.setGuestMode(true);
    const guest = StorageService.getInstance().logoutPreserveLocalData();
    this.notify(null, true);
    return guest;
  }
}

export const authService = AuthService.getInstance();
