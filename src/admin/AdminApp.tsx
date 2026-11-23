/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Lock,
  LogOut,
  Users,
  Store,
  CreditCard,
  Boxes,
  Megaphone,
  Settings,
  BarChart3,
  LifeBuoy,
  ScrollText,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Search,
  Ban,
  Check,
  Plus,
  Trash2,
  Download,
  Menu,
  X,
  Database,
  Sparkles,
  Server
} from 'lucide-react';
import { apiRequest, isBackendConfigured } from '../services/api/cloudflareClient';
import { PREVIEW_ADMIN_OVERVIEW } from '../services/preview/mockData';
import { MASTER_CATEGORIES, MASTER_CATALOGUE_ITEMS } from '../data/masterCatalogue';

const OWNER_EMAIL = (import.meta.env.VITE_ADMIN_OWNER_EMAIL || 'akashraj8434@gmail.com').trim().toLowerCase();
const OWNER_TOKEN_KEY = 'khata_owner_admin_token';
const OWNER_STATE_KEY = 'khata_owner_admin_profile';

const DEFAULT_ALLOWED_HOSTNAMES = ['khataeasy-admin.pages.dev', 'admin.bsmofficial.in', 'localhost', '127.0.0.1'];

type AdminSection =
  | 'overview'
  | 'users'
  | 'shops'
  | 'subscriptions'
  | 'catalogue'
  | 'announcements'
  | 'settings'
  | 'reports'
  | 'support'
  | 'security';

interface OwnerSessionProfile {
  id: 'owner';
  email: string;
  name: string;
  mustChangePassword: boolean;
  isPreview?: boolean;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone_number?: string;
  plan: 'free' | 'premium_monthly' | 'premium_yearly';
  subscription_status: 'active' | 'past_due' | 'cancelled' | 'expired';
  is_blocked: number | boolean;
  block_reason?: string | null;
  preferred_mode?: string;
  language?: string;
  created_at: string;
}

interface AdminShopRow {
  id: string;
  name: string;
  owner_id: string;
  category?: string;
  city?: string;
  state?: string;
  is_gst_enabled?: number | boolean;
  created_at: string;
}

interface AdminAnnouncementRow {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  is_active: number | boolean;
  updated_at: string;
}

interface AdminTicketRow {
  id: string;
  user_id?: string | null;
  user_email?: string | null;
  subject: string;
  message: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  owner_reply?: string | null;
  created_at: string;
  updated_at: string;
}

interface AdminBrandRow {
  id: string;
  name: string;
  category_id?: string | null;
  is_active: number | boolean;
}

interface AdminAuditRow {
  id: string;
  action: string;
  actor_email: string;
  target_type: string;
  target_id?: string | null;
  details: string;
  created_at: string;
}

interface OverviewPayload {
  users: AdminUserRow[];
  shops: AdminShopRow[];
  settings: {
    pricing: { monthlyRupees: number; yearlyRupees: number };
    features: { gstBillingEnabled: boolean; cloudSyncEnabled: boolean; freeCustomerLimit: number };
    inventory_config: {
      defaultLowStockThreshold: number;
      allowNegativeStock: boolean;
      enableExpiryTracking: boolean;
      enableBrands: boolean;
    };
    maintenance: { enabled: boolean; message: string };
    security: {
      requireEmailVerification: boolean;
      maxSessionsPerUser: number;
      rateLimitLoginPer15m: number;
      rateLimitResetPerHour: number;
    };
  };
  announcements: AdminAnnouncementRow[];
  tickets: AdminTicketRow[];
  auditLogs: AdminAuditRow[];
  brands: AdminBrandRow[];
  categories?: any[];
  catalogueItems?: any[];
  syncMonitor: { totalSyncedOperations: number; lastSyncAt: string | null };
}

function validateStrongOwnerPassword(pwd: string): string | null {
  if (!pwd || pwd.length < 12) return 'Password must be at least 12 characters long.';
  if (!/[A-Z]/.test(pwd)) return 'Include at least 1 uppercase letter.';
  if (!/[a-z]/.test(pwd)) return 'Include at least 1 lowercase letter.';
  if (!/[0-9]/.test(pwd)) return 'Include at least 1 number.';
  if (!/[^A-Za-z0-9]/.test(pwd)) return 'Include at least 1 special character.';
  return null;
}

function clonePreviewOverview(): OverviewPayload {
  return JSON.parse(JSON.stringify(PREVIEW_ADMIN_OVERVIEW)) as OverviewPayload;
}

function isOriginPermitted(): { permitted: boolean; hostname: string } {
  if (typeof window === 'undefined') return { permitted: true, hostname: 'localhost' };
  const host = window.location.hostname.toLowerCase();
  if (!isBackendConfigured()) {
    // AI Studio Preview runs on dynamic preview origins without production credentials
    return { permitted: true, hostname: host };
  }
  const extraRaw = (import.meta.env.VITE_ALLOWED_ADMIN_ORIGINS || '')
    .split(',')
    .map((s: string) => s.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0])
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ALLOWED_HOSTNAMES, ...extraRaw]);
  return {
    permitted: allowed.has(host) || host.endsWith('.khataeasy-admin.pages.dev'),
    hostname: host,
  };
}

export const AdminApp: React.FC = () => {
  const backendReady = isBackendConfigured();
  const originCheck = isOriginPermitted();

  // Auth & Session State
  const [owner, setOwner] = useState<OwnerSessionProfile | null>(() => {
    try {
      const saved = sessionStorage.getItem(OWNER_STATE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(OWNER_TOKEN_KEY));
  const [authView, setAuthView] = useState<'login' | 'bootstrap' | 'forgot'>('login');

  // Login / Bootstrap / Change Password Forms
  const [loginEmail, setLoginEmail] = useState(OWNER_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [bootstrapPassword, setBootstrapPassword] = useState('');
  const [bootstrapConfirm, setBootstrapConfirm] = useState('');

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');

  // Status / Notices
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Console Navigation & Data
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [overview, setOverview] = useState<OverviewPayload>(() => clonePreviewOverview());
  const [healthStatus, setHealthStatus] = useState<string>(backendReady ? 'Pending Check' : 'Frontend Preview');

  // Module Local Filter / Edit States
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'paid' | 'free' | 'blocked'>('all');
  const [blockingUser, setBlockingUser] = useState<AdminUserRow | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  const [monthlyPriceInput, setMonthlyPriceInput] = useState(49);
  const [yearlyPriceInput, setYearlyPriceInput] = useState(399);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandCategory, setNewBrandCategory] = useState('kirana');

  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [annActive, setAnnActive] = useState(true);

  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Sync settings inputs whenever overview updates
  useEffect(() => {
    setMonthlyPriceInput(overview.settings.pricing.monthlyRupees ?? 49);
    setYearlyPriceInput(overview.settings.pricing.yearlyRupees ?? 399);
  }, [overview.settings.pricing.monthlyRupees, overview.settings.pricing.yearlyRupees]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const appendPreviewAudit = (action: string, targetType: string, targetId: string | null, details: string) => {
    setOverview(prev => ({
      ...prev,
      auditLogs: [
        {
          id: `aa_${Date.now()}`,
          action,
          actor_email: OWNER_EMAIL,
          target_type: targetType,
          target_id: targetId,
          details,
          created_at: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
  };

  const fetchOverview = async (activeToken?: string | null) => {
    if (!backendReady || owner?.isPreview) return;
    const t = activeToken ?? token;
    if (!t) return;
    setBusy(true);
    try {
      const data = await apiRequest<OverviewPayload>('/api/admin/overview', { token: t });
      setOverview(data);
      const h = await apiRequest<{ status: string; database: string }>('/api/health').catch(() => null);
      if (h) setHealthStatus(`Healthy (${h.database})`);
    } catch (err: any) {
      if (err?.status === 401) {
        handleLogout();
      } else {
        showNotice('err', err?.message || 'Unable to load Cloudflare D1 overview.');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (owner && !owner.mustChangePassword && backendReady && token && !owner.isPreview) {
      fetchOverview(token);
    }
  }, [owner?.id, owner?.mustChangePassword]);

  // --- Auth Handlers ---
  const handleEnterPreview = (requirePwdChange = false) => {
    const previewProfile: OwnerSessionProfile = {
      id: 'owner',
      email: OWNER_EMAIL,
      name: 'Platform Owner (Preview)',
      mustChangePassword: requirePwdChange,
      isPreview: true,
    };
    setOwner(previewProfile);
    setOverview(clonePreviewOverview());
    sessionStorage.setItem(OWNER_STATE_KEY, JSON.stringify(previewProfile));
    setHealthStatus('Frontend Preview (Mock Data)');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (cleanEmail !== OWNER_EMAIL) {
      setAuthError(`Access restricted strictly to single application owner (${OWNER_EMAIL}).`);
      return;
    }

    if (!backendReady) {
      if (loginPassword.length < 6) {
        setAuthError('Enter any 6+ character demo password in Frontend Preview Mode, or click Enter Owner Preview.');
        return;
      }
      handleEnterPreview(false);
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest<{ owner: OwnerSessionProfile; token: string }>('/api/admin/login', {
        method: 'POST',
        body: { email: cleanEmail, password: loginPassword },
      });
      setToken(res.token);
      setOwner(res.owner);
      sessionStorage.setItem(OWNER_TOKEN_KEY, res.token);
      sessionStorage.setItem(OWNER_STATE_KEY, JSON.stringify(res.owner));
      setLoginPassword('');
    } catch (err: any) {
      setAuthError(err?.message || 'Owner login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (cleanEmail !== OWNER_EMAIL) {
      setAuthError(`Public admin registration is disabled. Restricted strictly to ${OWNER_EMAIL}.`);
      return;
    }
    const pwdErr = validateStrongOwnerPassword(bootstrapPassword);
    if (pwdErr) {
      setAuthError(pwdErr);
      return;
    }
    if (bootstrapPassword !== bootstrapConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }

    if (!backendReady) {
      handleEnterPreview(true);
      return;
    }

    if (!bootstrapSecret.trim()) {
      setAuthError('Enter the server-side OWNER_BOOTSTRAP_SECRET token.');
      return;
    }

    setBusy(true);
    try {
      await apiRequest('/api/admin/bootstrap', {
        method: 'POST',
        body: {
          email: cleanEmail,
          password: bootstrapPassword,
          bootstrapToken: bootstrapSecret.trim(),
        },
      });
      setBootstrapPassword('');
      setBootstrapConfirm('');
      setBootstrapSecret('');
      setAuthView('login');
      setAuthInfo('One-time Owner account created in Cloudflare D1. Sign in to complete mandatory password rotation.');
    } catch (err: any) {
      setAuthError(err?.message || 'Owner bootstrap failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (cleanEmail !== OWNER_EMAIL) {
      setAuthError(`Only ${OWNER_EMAIL} is registered as Application Owner.`);
      return;
    }
    if (!backendReady) {
      setAuthInfo(`Preview Mode: Password reset flow simulated for ${OWNER_EMAIL}.`);
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ message?: string }>('/api/admin/forgot-password', {
        method: 'POST',
        body: { email: cleanEmail },
      });
      setAuthInfo(res.message || `Reset link sent to ${OWNER_EMAIL}.`);
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to process password reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeMandatoryPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const pwdErr = validateStrongOwnerPassword(newPwd);
    if (pwdErr) {
      setAuthError(pwdErr);
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setAuthError('New password and confirmation do not match.');
      return;
    }

    if (!backendReady || owner?.isPreview) {
      const updated = { ...(owner as OwnerSessionProfile), mustChangePassword: false };
      setOwner(updated);
      sessionStorage.setItem(OWNER_STATE_KEY, JSON.stringify(updated));
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      appendPreviewAudit('OWNER_PASSWORD_CHANGED', 'owner', 'owner', 'Rotated initial owner password in preview');
      return;
    }

    setBusy(true);
    try {
      await apiRequest('/api/admin/change-password', {
        method: 'POST',
        token,
        body: { currentPassword: currentPwd, newPassword: newPwd },
      });
      const updated = { ...(owner as OwnerSessionProfile), mustChangePassword: false };
      setOwner(updated);
      sessionStorage.setItem(OWNER_STATE_KEY, JSON.stringify(updated));
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      fetchOverview(token);
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (backendReady && token && !owner?.isPreview) {
      await apiRequest('/api/admin/logout', { method: 'POST', token }).catch(() => {});
    }
    sessionStorage.removeItem(OWNER_TOKEN_KEY);
    sessionStorage.removeItem(OWNER_STATE_KEY);
    setToken(null);
    setOwner(null);
    setAuthError(null);
    setAuthInfo(null);
  };

  // --- Owner Console Operations ---
  const handleToggleBlockUser = async (target: AdminUserRow, block: boolean, reason?: string) => {
    if (!backendReady || owner?.isPreview) {
      setOverview(prev => ({
        ...prev,
        users: prev.users.map(u =>
          u.id === target.id ? { ...u, is_blocked: block ? 1 : 0, block_reason: block ? reason || 'Blocked by Owner' : null } : u
        ),
      }));
      appendPreviewAudit(block ? 'USER_BLOCKED' : 'USER_UNBLOCKED', 'user', target.id, `${target.email} (${reason || 'status updated'})`);
      showNotice('ok', `${target.name} ${block ? 'blocked' : 'unblocked'}.`);
      setBlockingUser(null);
      setBlockReasonInput('');
      return;
    }
    try {
      await apiRequest(`/api/admin/users/${target.id}/block`, {
        method: 'PATCH',
        token,
        body: { isBlocked: block, reason },
      });
      showNotice('ok', `${target.name} ${block ? 'blocked' : 'unblocked'}.`);
      setBlockingUser(null);
      setBlockReasonInput('');
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to update block status.');
    }
  };

  const handleUpdateUserSubscription = async (
    target: AdminUserRow,
    plan: AdminUserRow['plan'],
    subscriptionStatus: AdminUserRow['subscription_status']
  ) => {
    if (!backendReady || owner?.isPreview) {
      setOverview(prev => ({
        ...prev,
        users: prev.users.map(u => (u.id === target.id ? { ...u, plan, subscription_status: subscriptionStatus } : u)),
      }));
      appendPreviewAudit('USER_SUBSCRIPTION_UPDATED', 'user', target.id, `${target.email}: ${plan} / ${subscriptionStatus}`);
      showNotice('ok', `Updated ${target.name} subscription to ${plan.replace('_', ' ')} (${subscriptionStatus}).`);
      return;
    }
    try {
      await apiRequest(`/api/admin/users/${target.id}/subscription`, {
        method: 'PATCH',
        token,
        body: { plan, subscriptionStatus },
      });
      showNotice('ok', 'Subscription updated in Cloudflare D1.');
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to update subscription.');
    }
  };

  const saveSettingsPartial = async (partial: Partial<OverviewPayload['settings']>, label: string) => {
    const merged = { ...overview.settings, ...partial };
    if (!backendReady || owner?.isPreview) {
      setOverview(prev => ({ ...prev, settings: merged }));
      appendPreviewAudit('PLATFORM_SETTINGS_UPDATED', 'settings', 'app_settings', label);
      showNotice('ok', `${label} saved.`);
      return;
    }
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        token,
        body: partial,
      });
      setOverview(prev => ({ ...prev, settings: merged }));
      showNotice('ok', `${label} saved to Cloudflare D1.`);
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to update settings.');
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annMessage.trim()) return;
    if (!backendReady || owner?.isPreview) {
      const nextAnn: AdminAnnouncementRow = {
        id: `ann_${Date.now()}`,
        title: annTitle.trim() || 'Platform Announcement',
        message: annMessage.trim(),
        severity: annSeverity,
        is_active: annActive ? 1 : 0,
        updated_at: new Date().toISOString(),
      };
      setOverview(prev => ({
        ...prev,
        announcements: [nextAnn, ...prev.announcements.map(a => ({ ...a, is_active: 0 }))],
      }));
      appendPreviewAudit('ANNOUNCEMENT_SAVED', 'announcement', nextAnn.id, nextAnn.message);
      setAnnTitle('');
      setAnnMessage('');
      showNotice('ok', 'Announcement updated.');
      return;
    }
    try {
      await apiRequest('/api/admin/announcements', {
        method: 'POST',
        token,
        body: {
          title: annTitle.trim() || 'Platform Announcement',
          message: annMessage.trim(),
          severity: annSeverity,
          isActive: annActive,
        },
      });
      setAnnTitle('');
      setAnnMessage('');
      showNotice('ok', 'Announcement published to D1.');
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Unable to publish announcement.');
    }
  };

  const handleAddBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    if (!backendReady || owner?.isPreview) {
      const id = `brd_${Date.now()}`;
      setOverview(prev => ({
        ...prev,
        brands: [...prev.brands, { id, name: newBrandName.trim(), category_id: newBrandCategory, is_active: 1 }],
      }));
      appendPreviewAudit('BRAND_ADDED', 'brand', id, newBrandName.trim());
      setNewBrandName('');
      showNotice('ok', 'Brand added to catalogue configuration.');
      return;
    }
    try {
      await apiRequest('/api/admin/brands', {
        method: 'POST',
        token,
        body: { name: newBrandName.trim(), categoryId: newBrandCategory },
      });
      setNewBrandName('');
      showNotice('ok', 'Brand added to Cloudflare D1.');
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to add brand.');
    }
  };

  const handleDeleteBrand = async (brand: AdminBrandRow) => {
    if (!backendReady || owner?.isPreview) {
      setOverview(prev => ({ ...prev, brands: prev.brands.filter(b => b.id !== brand.id) }));
      appendPreviewAudit('BRAND_REMOVED', 'brand', brand.id, brand.name);
      showNotice('ok', `Removed brand ${brand.name}.`);
      return;
    }
    try {
      await apiRequest(`/api/admin/brands/${brand.id}`, { method: 'DELETE', token });
      showNotice('ok', `Removed brand ${brand.name}.`);
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to delete brand.');
    }
  };

  const handlePublishMasterCatalogue = async () => {
    if (!backendReady || owner?.isPreview) {
      appendPreviewAudit(
        'MASTER_CATALOGUE_PUBLISHED',
        'catalogue',
        'master',
        `Previewed publish of ${MASTER_CATEGORIES.length} categories & ${MASTER_CATALOGUE_ITEMS.length} items`
      );
      showNotice('ok', `Preview: Synced ${MASTER_CATEGORIES.length} categories & ${MASTER_CATALOGUE_ITEMS.length} items.`);
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/api/admin/catalogue/publish', {
        method: 'POST',
        token,
        body: { categories: MASTER_CATEGORIES, items: MASTER_CATALOGUE_ITEMS },
      });
      showNotice('ok', `Published ${MASTER_CATEGORIES.length} categories & ${MASTER_CATALOGUE_ITEMS.length} items to D1.`);
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Catalogue publish failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTicket = async (ticket: AdminTicketRow, status: AdminTicketRow['status']) => {
    const reply = (ticketReplies[ticket.id] ?? ticket.owner_reply ?? '').trim();
    if (!backendReady || owner?.isPreview) {
      setOverview(prev => ({
        ...prev,
        tickets: prev.tickets.map(t =>
          t.id === ticket.id ? { ...t, status, owner_reply: reply || t.owner_reply, updated_at: new Date().toISOString() } : t
        ),
      }));
      appendPreviewAudit('SUPPORT_TICKET_UPDATED', 'ticket', ticket.id, `Status=${status}`);
      showNotice('ok', `Ticket ${ticket.id} marked ${status}.`);
      return;
    }
    try {
      await apiRequest(`/api/admin/tickets/${ticket.id}`, {
        method: 'PATCH',
        token,
        body: { status, ownerReply: reply },
      });
      showNotice('ok', `Ticket ${ticket.id} updated.`);
      fetchOverview();
    } catch (err: any) {
      showNotice('err', err?.message || 'Failed to update ticket.');
    }
  };

  const exportJsonSnapshot = (filename: string, payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Computed Analytics
  const metrics = useMemo(() => {
    const totalUsers = overview.users.length;
    const paidMonthly = overview.users.filter(u => u.plan === 'premium_monthly').length;
    const paidYearly = overview.users.filter(u => u.plan === 'premium_yearly').length;
    const blockedCount = overview.users.filter(u => Boolean(u.is_blocked)).length;
    const freeCount = totalUsers - paidMonthly - paidYearly;
    const monthlyRev =
      paidMonthly * (overview.settings.pricing.monthlyRupees || 49) +
      Math.round((paidYearly * (overview.settings.pricing.yearlyRupees || 399)) / 12);
    const annualArr =
      paidMonthly * (overview.settings.pricing.monthlyRupees || 49) * 12 +
      paidYearly * (overview.settings.pricing.yearlyRupees || 399);
    const openTickets = overview.tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
    return { totalUsers, paidMonthly, paidYearly, freeCount, blockedCount, monthlyRev, annualArr, openTickets };
  }, [overview]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return overview.users.filter(u => {
      if (userFilter === 'paid' && u.plan === 'free') return false;
      if (userFilter === 'free' && u.plan !== 'free') return false;
      if (userFilter === 'blocked' && !u.is_blocked) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone_number || '').includes(q)
      );
    });
  }, [overview.users, userSearch, userFilter]);

  // --- Origin Restriction Gate ---
  if (!originCheck.permitted) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-2xl bg-slate-900 border border-rose-500/40 space-y-3 text-center">
          <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-extrabold text-white">Restricted Admin Origin</h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            Host <span className="font-mono text-slate-200">{originCheck.hostname}</span> is not in the permitted Owner Console origins (
            <span className="font-mono">khataeasy-admin.pages.dev</span> / <span className="font-mono">admin.bsmofficial.in</span>).
          </p>
        </div>
      </div>
    );
  }

  // --- Screen 1: Unauthenticated Owner Login / Controlled One-Time Bootstrap ---
  if (!owner) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-lg">
                ₹
              </div>
              <div>
                <h1 className="text-base font-extrabold text-white">KhataEasy Owner Console</h1>
                <p className="text-[11px] text-slate-400">
                  Single-Owner Restricted Governance · {backendReady ? 'Cloudflare Workers + D1' : 'Frontend Preview Mode'}
                </p>
              </div>
            </div>
          </div>

          {!backendReady && (
            <div className="p-3.5 rounded-2xl bg-indigo-950/70 border border-indigo-700/60 space-y-2.5 text-xs">
              <div className="font-bold text-indigo-200">AI Studio Frontend Preview Mode</div>
              <p className="text-indigo-300/90 leading-relaxed">
                No Cloudflare Worker API URL configured. Launch instant Owner Console preview with interactive sample data across all management modules.
              </p>
              <button
                type="button"
                onClick={() => handleEnterPreview(false)}
                className="w-full min-h-[42px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Enter Owner Preview</span>
              </button>
            </div>
          )}

          {/* Switcher: Login vs One-Time Bootstrap */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setAuthView('login');
                setAuthError(null);
                setAuthInfo(null);
              }}
              className={`py-2 rounded-lg transition-colors ${
                authView === 'login' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Owner Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthView('bootstrap');
                setAuthError(null);
                setAuthInfo(null);
              }}
              className={`py-2 rounded-lg transition-colors ${
                authView === 'bootstrap' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              First-Time Setup
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-700/70 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{authError}</span>
            </div>
          )}
          {authInfo && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-700/70 text-emerald-200 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{authInfo}</span>
            </div>
          )}

          {authView === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">Authorized Owner Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-300">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthView('forgot');
                      setAuthError(null);
                      setAuthInfo(null);
                    }}
                    className="text-indigo-400 hover:underline font-semibold"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-extrabold transition-colors"
              >
                {busy ? 'Authenticating...' : 'Sign In as Application Owner'}
              </button>
            </form>
          )}

          {authView === 'bootstrap' && (
            <form onSubmit={handleBootstrap} className="space-y-3 text-xs">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Controlled one-time Owner setup for <span className="font-mono text-slate-200">{OWNER_EMAIL}</span>. Public registration and secondary admins are permanently disabled.
              </p>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Owner Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              {backendReady && (
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Server Bootstrap Secret</label>
                  <input
                    type="password"
                    required
                    value={bootstrapSecret}
                    onChange={e => setBootstrapSecret(e.target.value)}
                    placeholder="OWNER_BOOTSTRAP_SECRET"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                  />
                </div>
              )}
              <div>
                <label className="font-bold text-slate-300 block mb-1">Initial Owner Password (12+ chars, strong)</label>
                <input
                  type="password"
                  required
                  value={bootstrapPassword}
                  onChange={e => setBootstrapPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  value={bootstrapConfirm}
                  onChange={e => setBootstrapConfirm(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-colors"
              >
                {busy ? 'Bootstrapping...' : 'Complete One-Time Owner Bootstrap'}
              </button>
            </form>
          )}

          {authView === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">Owner Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                {busy ? 'Sending...' : 'Request Owner Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => setAuthView('login')}
                className="w-full py-1.5 text-slate-400 hover:text-white font-semibold"
              >
                &larr; Back to Owner Sign In
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Host: {originCheck.hostname}</span>
            <span>Role: Single Owner Only</span>
          </div>
        </div>
      </div>
    );
  }

  // --- Screen 2: Mandatory Password Change Gate ---
  if (owner.mustChangePassword) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-amber-500/40 p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">Mandatory Initial Password Change</h1>
              <p className="text-xs text-slate-400">Console access remains locked until password rotation completes.</p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-200 text-xs">{authError}</div>
          )}

          <form onSubmit={handleChangeMandatoryPassword} className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-300 block mb-1">Current Temporary Password</label>
              <input
                type="password"
                required={!owner.isPreview}
                value={currentPwd}
                onChange={e => setCurrentPwd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="font-bold text-slate-300 block mb-1">New Password (12+ chars, A-Z, a-z, 0-9, symbol)</label>
              <input
                type="password"
                required
                value={newPwd}
                onChange={e => setNewPwd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="font-bold text-slate-300 block mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmNewPwd}
                onChange={e => setConfirmNewPwd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 font-bold"
              >
                Sign Out
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                {busy ? 'Updating...' : 'Save Password & Unlock Console'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminSection; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'users', label: 'Users & Blocking', icon: Users, badge: metrics.blockedCount || undefined },
    { id: 'shops', label: 'Shops & Owners', icon: Store },
    { id: 'subscriptions', label: 'Subscriptions & Pricing', icon: CreditCard },
    { id: 'catalogue', label: 'Catalogue & Inventory', icon: Boxes },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'settings', label: 'Settings & Maintenance', icon: Settings },
    { id: 'reports', label: 'Reports & Exports', icon: Download },
    { id: 'support', label: 'Support & Issues', icon: LifeBuoy, badge: metrics.openTickets || undefined },
    { id: 'security', label: 'Security, Audits & Sync', icon: ScrollText },
  ];

  // --- Screen 3: Authenticated Single-Owner Admin Console ---
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-200"
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <span className="font-extrabold text-sm text-white">KhataEasy Owner</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-bold text-slate-300"
        >
          Sign Out
        </button>
      </header>

      {/* Left Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? 'fixed inset-y-0 left-0 z-40 block' : 'hidden'
        } lg:block lg:sticky lg:top-0 lg:h-screen w-64 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col`}
      >
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black">
            ₹
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-white truncate">KhataEasy Owner</div>
            <div className="text-[11px] text-slate-400 truncate">{owner.email}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-950/60 text-amber-300 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <div className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{healthStatus}</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-200 hover:text-rose-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full space-y-6">
        {/* Top Context Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div>
            <h1 className="text-xl font-extrabold text-white">
              {navItems.find(n => n.id === section)?.label}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Single-Owner Governance Console · {owner.isPreview ? 'Frontend Preview Mode (Interactive Sample State)' : 'Cloudflare Workers + D1 Live'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {backendReady && !owner.isPreview && (
              <button
                type="button"
                onClick={() => fetchOverview()}
                disabled={busy}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh D1</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportJsonSnapshot(`khataeasy-owner-snapshot-${new Date().toISOString().slice(0, 10)}.json`, overview)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Snapshot</span>
            </button>
          </div>
        </div>

        {actionMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              actionMsg.type === 'ok'
                ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
                : 'bg-rose-950/70 border-rose-700 text-rose-200'
            }`}
          >
            {actionMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{actionMsg.text}</span>
          </div>
        )}

        {/* 1. OVERVIEW & ANALYTICS */}
        {section === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="text-xs text-slate-400 font-semibold">Registered Accounts</div>
                <div className="text-2xl font-black text-white mt-1 tabular-nums">{metrics.totalUsers}</div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {metrics.freeCount} Free · {metrics.paidMonthly + metrics.paidYearly} Paid · {metrics.blockedCount} Blocked
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="text-xs text-slate-400 font-semibold">Active Shops</div>
                <div className="text-2xl font-black text-white mt-1 tabular-nums">{overview.shops.length}</div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  {overview.shops.filter(s => s.is_gst_enabled).length} GST-enabled shops
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="text-xs text-slate-400 font-semibold">Estimated MRR / ARR</div>
                <div className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">₹{metrics.monthlyRev}</div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">ARR: ₹{metrics.annualArr}/yr</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="text-xs text-slate-400 font-semibold">D1 Sync &amp; Support</div>
                <div className="text-2xl font-black text-indigo-400 mt-1 tabular-nums">
                  {overview.syncMonitor.totalSyncedOperations}
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  Synced ops · {metrics.openTickets} open tickets
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <h2 className="text-sm font-bold text-white">Recent Owner Audit Trail</h2>
                <div className="space-y-2 text-xs">
                  {overview.auditLogs.slice(0, 6).map(log => (
                    <div key={log.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-indigo-300">{log.action}</div>
                        <div className="text-slate-400 truncate">{log.details}</div>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0 tabular-nums">
                        {log.created_at.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <h2 className="text-sm font-bold text-white">Active Platform Configuration</h2>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">Official Paid Plans</span>
                    <span className="font-bold text-white tabular-nums">
                      ₹{overview.settings.pricing.monthlyRupees}/mo · ₹{overview.settings.pricing.yearlyRupees}/yr
                    </span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">Maintenance Mode</span>
                    <span className={`font-bold ${overview.settings.maintenance.enabled ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {overview.settings.maintenance.enabled ? 'ENABLED' : 'Operational'}
                    </span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">Single Admin Policy</span>
                    <span className="font-mono text-indigo-300">{OWNER_EMAIL}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-slate-400">Free Customer Cap</span>
                    <span className="font-bold text-white tabular-nums">
                      {overview.settings.features.freeCustomerLimit} customers
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. USERS & BLOCKING */}
        {section === 'users' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  placeholder="Search user name, email, or mobile..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex gap-1.5 text-xs font-bold">
                {(['all', 'paid', 'free', 'blocked'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setUserFilter(f)}
                    className={`px-3 py-2 rounded-xl border capitalize ${
                      userFilter === f
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {blockingUser && (
              <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-700/70 space-y-2.5 text-xs">
                <div className="font-bold text-rose-200">
                  Block account: {blockingUser.name} ({blockingUser.email})
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={blockReasonInput}
                    onChange={e => setBlockReasonInput(e.target.value)}
                    placeholder="Reason for suspension (optional)"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleToggleBlockUser(blockingUser, true, blockReasonInput)}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
                  >
                    Confirm Block
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockingUser(null)}
                    className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-3.5">User</th>
                    <th className="p-3.5">Mode &amp; Lang</th>
                    <th className="p-3.5">Subscription Plan</th>
                    <th className="p-3.5">Payment Status</th>
                    <th className="p-3.5">Account State</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredUsers.map(u => {
                    const blocked = Boolean(u.is_blocked);
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/30">
                        <td className="p-3.5">
                          <div className="font-bold text-white">{u.name}</div>
                          <div className="text-slate-400">{u.email}</div>
                          {u.phone_number && <div className="text-slate-500 font-mono">+91 {u.phone_number}</div>}
                        </td>
                        <td className="p-3.5 capitalize text-slate-300">
                          {u.preferred_mode || 'shop'} · {(u.language || 'en').toUpperCase()}
                        </td>
                        <td className="p-3.5">
                          <select
                            value={u.plan}
                            onChange={e =>
                              handleUpdateUserSubscription(u, e.target.value as AdminUserRow['plan'], u.subscription_status)
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                          >
                            <option value="free">Free (₹0)</option>
                            <option value="premium_monthly">Monthly (₹{overview.settings.pricing.monthlyRupees})</option>
                            <option value="premium_yearly">Yearly (₹{overview.settings.pricing.yearlyRupees})</option>
                          </select>
                        </td>
                        <td className="p-3.5">
                          <select
                            value={u.subscription_status}
                            onChange={e =>
                              handleUpdateUserSubscription(
                                u,
                                u.plan,
                                e.target.value as AdminUserRow['subscription_status']
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                          >
                            <option value="active">active</option>
                            <option value="past_due">past_due</option>
                            <option value="cancelled">cancelled</option>
                            <option value="expired">expired</option>
                          </select>
                        </td>
                        <td className="p-3.5">
                          {blocked ? (
                            <span className="text-rose-400 font-bold block">
                              Blocked {u.block_reason ? `(${u.block_reason})` : ''}
                            </span>
                          ) : (
                            <span className="text-emerald-400 font-bold">Active</span>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          {blocked ? (
                            <button
                              type="button"
                              onClick={() => handleToggleBlockUser(u, false)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 font-bold inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Unblock
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setBlockingUser(u)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 font-bold inline-flex items-center gap-1"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Block
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. SHOPS & OWNERS */}
        {section === 'shops' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3.5">Shop Name</th>
                  <th className="p-3.5">Shop Owner</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Location</th>
                  <th className="p-3.5">GST Billing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {overview.shops.map(s => {
                  const shopOwner = overview.users.find(u => u.id === s.owner_id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-800/30">
                      <td className="p-3.5 font-bold text-white">{s.name}</td>
                      <td className="p-3.5">
                        <div className="text-slate-200 font-semibold">{shopOwner?.name || s.owner_id}</div>
                        <div className="text-slate-400">{shopOwner?.email || '—'}</div>
                      </td>
                      <td className="p-3.5 text-slate-300">{s.category || 'General'}</td>
                      <td className="p-3.5 text-slate-400">
                        {[s.city, s.state].filter(Boolean).join(', ') || 'India'}
                      </td>
                      <td className="p-3.5">
                        <span className={s.is_gst_enabled ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                          {s.is_gst_enabled ? 'Enabled' : 'Non-GST'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. SUBSCRIPTIONS & PRICING */}
        {section === 'subscriptions' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={e => {
                e.preventDefault();
                saveSettingsPartial(
                  { pricing: { monthlyRupees: monthlyPriceInput, yearlyRupees: yearlyPriceInput } },
                  'Subscription Pricing'
                );
              }}
              className="lg:col-span-5 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs"
            >
              <h2 className="text-sm font-bold text-white">Published Plan Pricing (INR)</h2>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Monthly Plan Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={monthlyPriceInput}
                  onChange={e => setMonthlyPriceInput(Number(e.target.value) || 49)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Annual Plan Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={yearlyPriceInput}
                  onChange={e => setYearlyPriceInput(Number(e.target.value) || 399)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                Save Official Plan Pricing
              </button>
            </form>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-white">Subscriber Payment &amp; Tier Summary</h2>
              <div className="space-y-2">
                {overview.users.map(u => (
                  <div key={u.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-white">{u.name}</div>
                      <div className="text-slate-400">{u.email}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-indigo-300 capitalize">{u.plan.replace('_', ' ')}</div>
                      <div className="text-slate-400 capitalize">{u.subscription_status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. CATALOGUE, BRANDS & INVENTORY CONFIG */}
        {section === 'catalogue' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Brands Manager */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">Brand Management ({overview.brands.length})</h2>
                  <button
                    type="button"
                    onClick={handlePublishMasterCatalogue}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                  >
                    Sync 13 Categories ({MASTER_CATALOGUE_ITEMS.length} Items) to D1
                  </button>
                </div>

                <form onSubmit={handleAddBrand} className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newBrandName}
                    onChange={e => setNewBrandName(e.target.value)}
                    placeholder="Add brand name (e.g., Dabur)"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                  <select
                    value={newBrandCategory}
                    onChange={e => setNewBrandCategory(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {MASTER_CATEGORIES.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {overview.brands.map(b => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-white">{b.name}</span>
                        {b.category_id && <span className="text-slate-500 ml-2">({b.category_id})</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBrand(b)}
                        className="text-rose-400 hover:text-rose-300 p-1"
                        title="Remove Brand"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Inventory Configuration */}
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
                <h2 className="text-sm font-bold text-white">Global Inventory Configuration</h2>
                <div className="space-y-3">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Default Low-Stock Alert Threshold</label>
                    <input
                      type="number"
                      min={1}
                      value={overview.settings.inventory_config.defaultLowStockThreshold}
                      onChange={e =>
                        setOverview(prev => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            inventory_config: {
                              ...prev.settings.inventory_config,
                              defaultLowStockThreshold: Number(e.target.value) || 5,
                            },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white tabular-nums"
                    />
                  </div>
                  {[
                    { key: 'allowNegativeStock' as const, label: 'Allow Negative Stock Checkout' },
                    { key: 'enableExpiryTracking' as const, label: 'Enable Batch & Expiry Tracking' },
                    { key: 'enableBrands' as const, label: 'Enable Brand Tagging on Products' },
                  ].map(toggle => (
                    <label key={toggle.key} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                      <span className="font-semibold text-slate-200">{toggle.label}</span>
                      <input
                        type="checkbox"
                        checked={overview.settings.inventory_config[toggle.key]}
                        onChange={e =>
                          setOverview(prev => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              inventory_config: { ...prev.settings.inventory_config, [toggle.key]: e.target.checked },
                            },
                          }))
                        }
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      saveSettingsPartial(
                        { inventory_config: overview.settings.inventory_config },
                        'Inventory Configuration'
                      )
                    }
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                  >
                    Save Inventory Config
                  </button>
                </div>
              </div>
            </div>

            {/* Category & Product Summary */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 text-xs">
              <h2 className="text-sm font-bold text-white">
                Master Catalogue Categories ({MASTER_CATEGORIES.length}) · {MASTER_CATALOGUE_ITEMS.length} Standard Products/Services
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {MASTER_CATEGORIES.map(cat => {
                  const count = MASTER_CATALOGUE_ITEMS.filter(i => i.categoryId === cat.id).length;
                  return (
                    <div key={cat.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-white">{cat.name}</div>
                        <div className="text-slate-400">{cat.hindiName}</div>
                      </div>
                      <span className="font-mono font-bold text-indigo-300 tabular-nums">{count} items</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 6. ANNOUNCEMENTS & NOTIFICATIONS */}
        {section === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <form
              onSubmit={handleSaveAnnouncement}
              className="lg:col-span-5 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
            >
              <h2 className="text-sm font-bold text-white">Publish In-App Announcement</h2>
              <input
                type="text"
                value={annTitle}
                onChange={e => setAnnTitle(e.target.value)}
                placeholder="Title (e.g., GST Invoice Update)"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
              <textarea
                rows={3}
                required
                value={annMessage}
                onChange={e => setAnnMessage(e.target.value)}
                placeholder="Announcement message shown across consumer app..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={annSeverity}
                  onChange={e => setAnnSeverity(e.target.value as any)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </select>
                <label className="flex items-center gap-2 text-slate-300 font-semibold">
                  <input type="checkbox" checked={annActive} onChange={e => setAnnActive(e.target.checked)} />
                  Publish Active
                </label>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                Broadcast Announcement
              </button>
            </form>

            <div className="lg:col-span-7 p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
              <h2 className="text-sm font-bold text-white">Notification &amp; Banner History</h2>
              {overview.announcements.map(a => (
                <div key={a.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{a.title}</span>
                    <span className={a.is_active ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                      {a.is_active ? 'Active' : 'Archived'}
                    </span>
                  </div>
                  <p className="text-slate-300">{a.message}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 7. APP SETTINGS, FEATURE TOGGLES & MAINTENANCE MODE */}
        {section === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3.5">
              <h2 className="text-sm font-bold text-white">Platform Feature Toggles</h2>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <span className="font-semibold text-slate-200">GST Tax Invoice Billing</span>
                <input
                  type="checkbox"
                  checked={overview.settings.features.gstBillingEnabled}
                  onChange={e =>
                    setOverview(prev => ({
                      ...prev,
                      settings: { ...prev.settings, features: { ...prev.settings.features, gstBillingEnabled: e.target.checked } },
                    }))
                  }
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <span className="font-semibold text-slate-200">Paid Cloud Sync (Cloudflare D1)</span>
                <input
                  type="checkbox"
                  checked={overview.settings.features.cloudSyncEnabled}
                  onChange={e =>
                    setOverview(prev => ({
                      ...prev,
                      settings: { ...prev.settings, features: { ...prev.settings.features, cloudSyncEnabled: e.target.checked } },
                    }))
                  }
                />
              </label>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Free Plan Customer Cap</label>
                <input
                  type="number"
                  min={10}
                  value={overview.settings.features.freeCustomerLimit}
                  onChange={e =>
                    setOverview(prev => ({
                      ...prev,
                      settings: { ...prev.settings, features: { ...prev.settings.features, freeCustomerLimit: Number(e.target.value) || 50 } },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => saveSettingsPartial({ features: overview.settings.features }, 'Feature Toggles')}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                Save Feature Toggles
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3.5">
              <h2 className="text-sm font-bold text-white">Maintenance Mode Control</h2>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                <span className="font-semibold text-slate-200">Enable Scheduled Maintenance Notice</span>
                <input
                  type="checkbox"
                  checked={overview.settings.maintenance.enabled}
                  onChange={e =>
                    setOverview(prev => ({
                      ...prev,
                      settings: { ...prev.settings, maintenance: { ...prev.settings.maintenance, enabled: e.target.checked } },
                    }))
                  }
                />
              </label>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Maintenance Banner Message</label>
                <textarea
                  rows={3}
                  value={overview.settings.maintenance.message}
                  onChange={e =>
                    setOverview(prev => ({
                      ...prev,
                      settings: { ...prev.settings, maintenance: { ...prev.settings.maintenance, message: e.target.value } },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => saveSettingsPartial({ maintenance: overview.settings.maintenance }, 'Maintenance Mode')}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold"
              >
                Update Maintenance Status
              </button>
            </div>
          </div>
        )}

        {/* 8. REPORTS (USER, SHOP & REVENUE) */}
        {section === 'reports' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white">User Report</h2>
              <div className="space-y-1.5 text-slate-300 tabular-nums">
                <div>Total Users: {metrics.totalUsers}</div>
                <div>Shop Mode: {overview.users.filter(u => u.preferred_mode !== 'personal').length}</div>
                <div>Personal Mode: {overview.users.filter(u => u.preferred_mode === 'personal').length}</div>
                <div>Blocked: {metrics.blockedCount}</div>
              </div>
              <button
                type="button"
                onClick={() => exportJsonSnapshot('khataeasy-users-report.json', overview.users)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white"
              >
                Download User Report
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white">Shop Report</h2>
              <div className="space-y-1.5 text-slate-300 tabular-nums">
                <div>Total Shops: {overview.shops.length}</div>
                <div>GST Shops: {overview.shops.filter(s => s.is_gst_enabled).length}</div>
                <div>States Represented: {new Set(overview.shops.map(s => s.state).filter(Boolean)).size}</div>
              </div>
              <button
                type="button"
                onClick={() => exportJsonSnapshot('khataeasy-shops-report.json', overview.shops)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white"
              >
                Download Shop Report
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white">Revenue Report</h2>
              <div className="space-y-1.5 text-slate-300 tabular-nums">
                <div>Monthly Subscribers: {metrics.paidMonthly} (₹{overview.settings.pricing.monthlyRupees}/mo)</div>
                <div>Yearly Subscribers: {metrics.paidYearly} (₹{overview.settings.pricing.yearlyRupees}/yr)</div>
                <div className="text-emerald-400 font-bold">Estimated MRR: ₹{metrics.monthlyRev}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportJsonSnapshot('khataeasy-revenue-report.json', {
                    pricing: overview.settings.pricing,
                    metrics,
                    generatedAt: new Date().toISOString(),
                  })
                }
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white"
              >
                Download Revenue Report
              </button>
            </div>
          </div>
        )}

        {/* 9. SUPPORT & ISSUES */}
        {section === 'support' && (
          <div className="space-y-3 text-xs">
            {overview.tickets.map(t => (
              <div key={t.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-slate-400 mr-2">{t.id}</span>
                    <span className="font-bold text-white text-sm">{t.subject}</span>
                  </div>
                  <span className="font-bold capitalize text-indigo-300">{t.status.replace('_', ' ')}</span>
                </div>
                <p className="text-slate-300">{t.message}</p>
                <div className="text-slate-500">From: {t.user_email || t.user_id || 'Anonymous user'}</div>
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={ticketReplies[t.id] ?? t.owner_reply ?? ''}
                    onChange={e => setTicketReplies(prev => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder="Owner resolution note..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                  <select
                    value={t.status}
                    onChange={e => handleUpdateTicket(t, e.target.value as AdminTicketRow['status'])}
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 10. SECURITY, AUDIT LOGS & BACKUP/SYNC MONITOR */}
        {section === 'security' && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-indigo-400" />
                  <span>Security &amp; Abuse Protection Settings</span>
                </h2>
                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <span>Require Email Verification for Cloud Features</span>
                  <input
                    type="checkbox"
                    checked={overview.settings.security.requireEmailVerification}
                    onChange={e =>
                      setOverview(prev => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          security: { ...prev.settings.security, requireEmailVerification: e.target.checked },
                        },
                      }))
                    }
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-slate-400 block mb-1">Login Rate Limit (15m)</label>
                    <input
                      type="number"
                      min={3}
                      value={overview.settings.security.rateLimitLoginPer15m}
                      onChange={e =>
                        setOverview(prev => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            security: { ...prev.settings.security, rateLimitLoginPer15m: Number(e.target.value) || 15 },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Password Reset Limit (/hr)</label>
                    <input
                      type="number"
                      min={1}
                      value={overview.settings.security.rateLimitResetPerHour}
                      onChange={e =>
                        setOverview(prev => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            security: { ...prev.settings.security, rateLimitResetPerHour: Number(e.target.value) || 5 },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveSettingsPartial({ security: overview.settings.security }, 'Security Policies')}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                >
                  Save Security Policy
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-emerald-400" />
                  <span>Backup &amp; Cloudflare D1 Sync Monitoring</span>
                </h2>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Engine Health</span>
                    <span className="font-bold text-emerald-400">{healthStatus}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Idempotent Sync Ops Committed</span>
                    <span className="font-bold text-white tabular-nums">
                      {overview.syncMonitor.totalSyncedOperations}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Last Sync Timestamp</span>
                    <span className="font-mono text-slate-300">
                      {overview.syncMonitor.lastSyncAt ? overview.syncMonitor.lastSyncAt.slice(0, 19).replace('T', ' ') : '—'}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  All paid sync operations are deduplicated via <span className="font-mono">sync_idempotency_keys</span> inside atomic <span className="font-mono">DB.batch(...)</span> SQLite/D1 transactions.
                </p>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white">Owner Audit Logs ({overview.auditLogs.length})</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {overview.auditLogs.map(log => (
                  <div key={log.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-indigo-300 mr-2">{log.action}</span>
                      <span className="text-slate-300">{log.details}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">{log.created_at}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
