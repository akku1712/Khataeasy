/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  User,
  Plus,
  LogIn,
  LogOut,
  ShieldCheck,
  Mail,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileText
} from 'lucide-react';
import { Shop, UserProfile } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { authService } from '../../services/auth/authService';
import { LegalModal } from './LegalModal';

interface ProfileModalProps {
  user: UserProfile;
  shop: Shop;
  shops: Shop[];
  isOpen: boolean;
  onClose: () => void;
  onUpdateUser: (partial: Partial<UserProfile>) => void;
  onSelectShop: (shopId: string) => void;
  onCreateShop: (name: string, category: string, phone: string, address: string) => void;
  onOpenPlans: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
  onLoadGuestDemo: () => void;
  onClearGuestDemo: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  shop,
  shops,
  isOpen,
  onClose,
  onUpdateUser,
  onSelectShop,
  onCreateShop,
  onOpenPlans,
  onOpenAuth,
  onLogout,
  onLoadGuestDemo,
  onClearGuestDemo,
}) => {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phoneNumber);
  const [showCreateShop, setShowCreateShop] = useState(false);
  const [newShopName, setNewShopName] = useState('');
  const [newShopCategory, setNewShopCategory] = useState('Kirana / General Store');
  const [newShopAddress, setNewShopAddress] = useState('');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [authActionMsg, setAuthActionMsg] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  if (!isOpen) return null;
  const t = getTranslation(user.language);

  const isGuest = Boolean(user.isGuest) || !authService.getCurrentFirebaseUser();

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({ name: name.trim(), phoneNumber: phone.trim() });
    setSavedMessage('Profile details saved locally.');
    setTimeout(() => setSavedMessage(null), 2500);
  };

  const handleCreateNewShop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShopName.trim()) return;
    onCreateShop(newShopName.trim(), newShopCategory, phone, newShopAddress.trim());
    setShowCreateShop(false);
    setNewShopName('');
    setNewShopAddress('');
  };

  const handleResendVerification = async () => {
    try {
      await authService.resendEmailVerification();
      setAuthActionMsg('Verification email sent. Check your inbox.');
    } catch (err: any) {
      setAuthActionMsg(err?.message || 'Could not send verification email.');
    }
  };

  const handleRefreshVerification = async () => {
    try {
      const status = await authService.refreshCurrentAuthUser();
      setAuthActionMsg(
        status.emailVerified ? 'Email verified successfully!' : 'Email still pending verification.'
      );
    } catch (err: any) {
      setAuthActionMsg(err?.message || 'Unable to refresh verification status.');
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
        <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                <User className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{t.profile}</h2>
                <p className="text-xs text-slate-500">Account, verification &amp; multi-shop manager</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-y-auto space-y-4 my-4 pr-1 flex-1">
            {savedMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                {savedMessage}
              </div>
            )}

            {authActionMsg && (
              <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-900">
                {authActionMsg}
              </div>
            )}

            {/* Firebase Authentication Status Card */}
            <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${isGuest ? 'text-amber-400' : 'text-emerald-400'}`} />
                  <span className="text-xs font-extrabold">
                    {isGuest ? 'Guest Mode (Local-Only)' : 'Verified Firebase Account'}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {isGuest ? 'Unauthenticated' : `UID: ${user.id.slice(0, 8)}...`}
                </span>
              </div>

              {isGuest ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Your entries are stored locally on this device. Sign in or create a free account to secure your profile and enable device protection.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth('login');
                      }}
                      className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth('register');
                      }}
                      className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
                    >
                      Create Account
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-[11px]">
                  <div className="flex flex-wrap gap-2 text-slate-300">
                    {user.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {user.email}
                        {user.emailVerified ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-3 h-3 text-amber-400" />
                        )}
                      </span>
                    )}
                  </div>

                  {user.email && !user.emailVerified && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 font-bold"
                      >
                        Resend Verification Email
                      </button>
                      <button
                        type="button"
                        onClick={handleRefreshVerification}
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-white font-bold"
                      >
                        Refresh Status
                      </button>
                    </div>
                  )}

                  {!confirmLogout ? (
                    <button
                      type="button"
                      onClick={() => setConfirmLogout(true)}
                      className="mt-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out (Keep Local Records)</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-200">Sign out? Local SQLite data stays safe.</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmLogout(false)}
                          className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmLogout(false);
                            onLogout();
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold"
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Form */}
            <form onSubmit={handleSaveProfile} className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Personal Information
              </h3>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit Indian mobile"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors"
                >
                  Save Info
                </button>
              </div>
            </form>

            {/* Active Shop Selector / Switcher */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  My Shops ({shops.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateShop(!showCreateShop)}
                  className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Shop</span>
                </button>
              </div>

              {showCreateShop ? (
                <form onSubmit={handleCreateNewShop} className="space-y-2.5 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    required
                    value={newShopName}
                    onChange={e => setNewShopName(e.target.value)}
                    placeholder="New Shop Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                  />
                  <input
                    type="text"
                    value={newShopCategory}
                    onChange={e => setNewShopCategory(e.target.value)}
                    placeholder="Business Category"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                  <input
                    type="text"
                    value={newShopAddress}
                    onChange={e => setNewShopAddress(e.target.value)}
                    placeholder="Shop Address (Optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateShop(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
                    >
                      Create &amp; Switch
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-2">
                  {shops.map(s => {
                    const isCurrent = s.id === shop.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => onSelectShop(s.id)}
                        className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                          isCurrent
                            ? 'border-purple-600 bg-purple-50/80 shadow-2xs'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div>
                          <div className="font-bold text-xs text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {s.category}
                            {s.phoneNumber ? ` · ${s.phoneNumber}` : ''}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-600 text-white">
                            Current
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Plan & Shortcuts */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-500 block">Subscription Plan</span>
                <span className="text-sm font-extrabold text-purple-900 capitalize">
                  {user.plan.replace('_', ' ')}
                </span>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenPlans();
                }}
                className="px-3.5 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 text-xs font-bold transition-colors"
              >
                View Plans
              </button>
            </div>

            {/* Guest-Only Explicit Sample Demo Controls */}
            {isGuest && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-medium">
                  {user.isDemoMode
                    ? 'Sample Demo Preview active (not synced).'
                    : 'Preview KhataEasy with labeled sample records?'}
                </span>
                {user.isDemoMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClearGuestDemo();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold shrink-0"
                  >
                    Clear Demo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadGuestDemo();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-100 text-purple-800 font-bold flex items-center gap-1 shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Explore Demo</span>
                  </button>
                )}
              </div>
            )}

            {/* Legal Links */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="hover:text-purple-700 underline flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" />
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="hover:text-purple-700 underline"
                >
                  Terms of Service
                </button>
              </div>
              <span>com.khataeasy.app</span>
            </div>
          </div>
        </div>
      </div>

      <LegalModal
        isOpen={legalDoc !== null}
        docType={legalDoc || 'privacy'}
        onClose={() => setLegalDoc(null)}
        onSwitchDoc={docType => setLegalDoc(docType)}
      />
    </>
  );
};
