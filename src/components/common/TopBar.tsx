/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Store,
  Home,
  Globe2,
  Wifi,
  WifiOff,
  User,
  Sparkles,
  ChevronDown,
  Repeat,
  Mic
} from 'lucide-react';
import { Shop, UserProfile, LanguageCode, AppMode } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface TopBarProps {
  user: UserProfile;
  shop: Shop;
  isOnline: boolean;
  pendingSyncCount: number;
  onOpenLanguage: () => void;
  onOpenProfile: () => void;
  onOpenPlans: () => void;
  onOpenShopSwitch: () => void;
  onToggleMode: (newMode: AppMode) => void;
  onOpenVoiceEntry?: () => void;
  onOpenAuth?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  user,
  shop,
  isOnline,
  pendingSyncCount,
  onOpenLanguage,
  onOpenProfile,
  onOpenPlans,
  onOpenShopSwitch,
  onToggleMode,
  onOpenVoiceEntry,
  onOpenAuth,
}) => {
  const t = getTranslation(user.language);
  const isShopMode = user.preferredMode === 'shop';
  const isGuest = Boolean(user.isGuest);
  const isPaid = user.plan === 'premium_monthly' || user.plan === 'premium_yearly';

  const statusText = !isOnline
    ? 'Offline'
    : isGuest
    ? 'Local (Guest)'
    : !isPaid
    ? 'Local-First'
    : pendingSyncCount > 0
    ? `${pendingSyncCount} sync`
    : 'Synced';

  const statusTitle = !isOnline
    ? 'Working Offline - Data saved locally in SQLite'
    : isGuest
    ? 'Guest Mode - Stored locally on this device only'
    : !isPaid
    ? 'Free Tier - Financial ledgers stay 100% private on device'
    : pendingSyncCount > 0
    ? `${pendingSyncCount} changes pending Firestore cloud sync`
    : 'Paid Cloud Sync Active';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand & Shop/Personal Context */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-sm shadow-purple-500/20 shrink-0 font-bold text-lg">
            ₹
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-purple-700 to-indigo-700 bg-clip-text text-transparent truncate">
                {t.appName}
              </span>
              {user.plan !== 'free' && (
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-purple-100 text-purple-800 tracking-wider">
                  PRO
                </span>
              )}
              {user.isDemoMode && (
                <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-800">
                  DEMO
                </span>
              )}
            </div>

            {isShopMode ? (
              <button
                onClick={onOpenShopSwitch}
                className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 transition-colors text-left truncate group"
                title={shop.name}
              >
                <Store className="w-3 h-3 text-slate-400 group-hover:text-purple-600 shrink-0" />
                <span className="truncate max-w-[120px] sm:max-w-[180px] font-medium text-slate-700">
                  {shop.name}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-700 shrink-0" />
              </button>
            ) : (
              <span className="text-xs text-purple-700 font-semibold flex items-center gap-1">
                <Home className="w-3 h-3 text-purple-600 shrink-0" />
                <span>{t.personalModeTitle}</span>
              </span>
            )}
          </div>
        </div>

        {/* Center/Right: Prominent Mode Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Prominent Mode Switcher Button */}
          <button
            onClick={() => onToggleMode(isShopMode ? 'personal' : 'shop')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-extrabold border transition-all cursor-pointer shadow-xs ${
              isShopMode
                ? 'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
            title={`${t.switchMode}: ${isShopMode ? t.personalModeTitle : t.shopModeTitle}`}
          >
            {isShopMode ? (
              <Store className="w-3.5 h-3.5 text-purple-700 shrink-0" />
            ) : (
              <Home className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            )}
            <span className="hidden xs:inline">
              {isShopMode ? t.shopModeTitle : t.personalModeTitle}
            </span>
            <Repeat className="w-3 h-3 opacity-60 ml-0.5" />
          </button>

          {/* Honest Online/Local/Sync status */}
          <button
            type="button"
            onClick={() => {
              if (isGuest && onOpenAuth) onOpenAuth();
            }}
            className={`hidden sm:flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium transition-colors ${
              !isOnline
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : isPaid && pendingSyncCount > 0
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : isPaid
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
            }`}
            title={statusTitle}
          >
            {!isOnline ? (
              <WifiOff className="w-3 h-3 text-rose-600" />
            ) : (
              <Wifi
                className={`w-3 h-3 ${
                  isPaid
                    ? pendingSyncCount > 0
                      ? 'text-amber-600 animate-pulse'
                      : 'text-emerald-600'
                    : 'text-slate-500'
                }`}
              />
            )}
            <span>{statusText}</span>
          </button>

          {/* Voice Khata Quick Trigger */}
          {onOpenVoiceEntry && (
            <button
              onClick={onOpenVoiceEntry}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors min-h-[36px]"
              title="Voice Khata (8 Languages)"
            >
              <Mic className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
              <span className="hidden sm:inline">Voice</span>
            </button>
          )}

          {/* Language Switcher */}
          <button
            onClick={onOpenLanguage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors min-h-[36px]"
            title="Change Language"
          >
            <Globe2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="font-semibold uppercase tracking-wider text-[11px]">
              {user.language}
            </span>
          </button>

          {/* Plans & Upgrades */}
          <button
            onClick={onOpenPlans}
            className={`hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              user.plan === 'free'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-xs hover:from-purple-700 hover:to-indigo-700'
                : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{user.plan === 'free' ? 'Upgrade' : 'Plan'}</span>
          </button>

          {/* User Profile */}
          <button
            onClick={onOpenProfile}
            className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors"
            title="User Profile & Settings"
          >
            <User className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
