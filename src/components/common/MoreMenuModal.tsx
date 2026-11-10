/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  X,
  Boxes,
  FileBarChart2,
  BookOpen,
  Settings,
  ShieldAlert,
  Sparkles,
  Globe2,
  ChevronRight,
  User,
  Banknote,
  Wallet,
  Target,
  Calculator,
  Users,
  Mic,
  Repeat
} from 'lucide-react';
import { TabType } from './BottomTabBar';
import { AppMode, LanguageCode, UserProfile } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface MoreMenuModalProps {
  isOpen: boolean;
  user: UserProfile;
  language: LanguageCode;
  mode: AppMode;
  onClose: () => void;
  onSelectTab: (tab: TabType) => void;
  onToggleMode: (mode: AppMode) => void;
  onOpenLanguage: () => void;
  onOpenPlans: () => void;
  onOpenAdmin: () => void;
  onOpenProfile: () => void;
  onOpenVoiceEntry?: () => void;
}

export const MoreMenuModal: React.FC<MoreMenuModalProps> = ({
  isOpen,
  user,
  language,
  mode,
  onClose,
  onSelectTab,
  onToggleMode,
  onOpenLanguage,
  onOpenPlans,
  onOpenAdmin,
  onOpenProfile,
  onOpenVoiceEntry,
}) => {
  if (!isOpen) return null;
  const t = getTranslation(language);
  const isShop = mode === 'shop';

  interface MenuItem {
    id: TabType | 'voice';
    label: string;
    sub: string;
    icon: React.ElementType;
    badge?: string;
    action?: () => void;
  }

  const shopMenuItems: MenuItem[] = [
    {
      id: 'inventory',
      label: t.navInventory,
      sub: 'Manage products, stock in/out & low stock alerts',
      icon: Boxes,
      badge: user.plan === 'free' ? 'PRO' : undefined,
    },
    {
      id: 'cashbook',
      label: 'Daily Cashbook (Rojmel)',
      sub: 'Drawer cash in/out, sales, jama & physical count',
      icon: Banknote,
    },
    {
      id: 'expenses',
      label: 'Shop Expenses & Profit Summary',
      sub: 'Rent, salaries, power & net operating earnings',
      icon: Wallet,
    },
    {
      id: 'reports',
      label: t.navReports + ' (PDF)',
      sub: 'Cashbook, customer balances & printable PDF reports',
      icon: FileBarChart2,
    },
    {
      id: 'passbook',
      label: 'Passbook & Cloud Backup',
      sub: 'Print passbook, download JSON backup & restore',
      icon: BookOpen,
    },
    {
      id: 'settings',
      label: 'Shop & Account Profile',
      sub: 'Manage shop details, GSTIN and multi-shop switcher',
      icon: User,
      action: onOpenProfile,
    },
  ];

  const personalMenuItems: MenuItem[] = [
    {
      id: 'p_savings',
      label: 'Savings Goals & Piggy Bank',
      sub: 'Emergency fund, vehicle, gold & education targets',
      icon: Target,
    },
    {
      id: 'p_calculators',
      label: 'Everyday Calculators',
      sub: 'GST tax, loan EMI, discounts and percentages',
      icon: Calculator,
    },
    {
      id: 'p_borrowed',
      label: 'Borrowed & Lent Money',
      sub: 'Track informal loans with friends and family',
      icon: Users,
    },
    {
      id: 'voice',
      label: 'Voice Entry (8 Languages)',
      sub: 'Fast hands-free entry in Telugu, Hindi, Tamil, etc.',
      icon: Mic,
      action: () => {
        if (onOpenVoiceEntry) onOpenVoiceEntry();
      },
    },
    {
      id: 'settings',
      label: 'Personal Profile & Settings',
      sub: 'Manage personal details and backup data',
      icon: User,
      action: onOpenProfile,
    },
  ];

  const menuItems: MenuItem[] = isShop ? shopMenuItems : personalMenuItems;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]">
        {/* Drag handle affordance */}
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isShop ? 'Shop Business Features' : 'Personal Features'}
            </h2>
            <p className="text-[11px] text-slate-500">
              Current Mode: <strong className="text-purple-700">{isShop ? 'Shop Mode' : 'Personal Mode'}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Shortcut Card */}
        <div className="pt-3 pb-1">
          <button
            onClick={() => {
              onClose();
              onToggleMode(isShop ? 'personal' : 'shop');
            }}
            className="w-full p-3 rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border border-purple-200/80 flex items-center justify-between transition-colors text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
                <Repeat className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-xs text-purple-900 block">
                  Switch to {isShop ? 'Personal & Family Mode' : 'Shop & Business Mode'}
                </span>
                <span className="text-[10px] text-purple-700">
                  {isShop
                    ? 'Track household expenses, bills & savings'
                    : 'Manage customer credit, billing & inventory'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-purple-600 shrink-0" />
          </button>
        </div>

        <div className="space-y-2 my-2 overflow-y-auto">
          {menuItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onClose();
                  if (item.action) {
                    item.action();
                  } else if (item.id !== 'voice') {
                    onSelectTab(item.id as TabType);
                  }
                }}
                className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-purple-50/70 border border-slate-200/80 hover:border-purple-200 flex items-center justify-between transition-colors text-left group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white text-purple-700 flex items-center justify-center border border-slate-200 group-hover:border-purple-300 shrink-0">
                    <Icon className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-purple-900">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-sm bg-purple-100 text-purple-800">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{item.sub}</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 shrink-0" />
              </button>
            );
          })}

          <div className="pt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenLanguage();
              }}
              className="p-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-xs font-bold text-slate-700 transition-colors"
            >
              <Globe2 className="w-4 h-4 text-purple-600" />
              <span>Language: {user.language.toUpperCase()}</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="p-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-xs font-bold text-slate-700 transition-colors"
            >
              <ShieldAlert className="w-4 h-4 text-purple-600" />
              <span>Admin Console</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
