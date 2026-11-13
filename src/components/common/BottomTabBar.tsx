/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  LayoutDashboard,
  Users2,
  Truck,
  Receipt,
  Boxes,
  FileBarChart2,
  BookOpen,
  Settings,
  MoreHorizontal,
  Wallet,
  Calendar,
  ListTodo,
  Target,
  Calculator,
  Users,
  Store,
  Home,
  Banknote
} from 'lucide-react';
import { getTranslation } from '../../i18n/translations';
import { AppMode, LanguageCode } from '../../types';

export type TabType =
  | 'home'
  | 'customers'
  | 'suppliers'
  | 'billing'
  | 'inventory'
  | 'cashbook'
  | 'expenses'
  | 'reports'
  | 'passbook'
  | 'settings'
  | 'p_home'
  | 'p_expenses'
  | 'p_reminders'
  | 'p_lists'
  | 'p_savings'
  | 'p_calculators'
  | 'p_borrowed';

interface BottomTabBarProps {
  currentTab: TabType;
  onChangeTab: (tab: TabType) => void;
  language: LanguageCode;
  mode: AppMode;
  onOpenMoreMenu: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  currentTab,
  onChangeTab,
  language,
  mode,
  onOpenMoreMenu,
}) => {
  const t = getTranslation(language);
  const isShop = mode === 'shop';

  const shopTabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: 'home', label: t.navHome, icon: LayoutDashboard },
    { id: 'customers', label: t.navKhata, icon: Users2 },
    { id: 'suppliers', label: t.navSuppliers, icon: Truck },
    { id: 'billing', label: t.navBilling, icon: Receipt },
  ];

  const personalTabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: 'p_home', label: t.navPersonalHome, icon: Home },
    { id: 'p_expenses', label: t.navPersonalExpenses, icon: Wallet },
    { id: 'p_reminders', label: t.navBillReminders, icon: Calendar },
    { id: 'p_lists', label: t.navShoppingLists, icon: ListTodo },
  ];

  const mainTabs = isShop ? shopTabs : personalTabs;

  const isMoreActive = isShop
    ? ['inventory', 'cashbook', 'expenses', 'reports', 'passbook', 'settings'].includes(currentTab)
    : ['p_savings', 'p_calculators', 'p_borrowed'].includes(currentTab);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-lg md:hidden">
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {mainTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col items-center justify-center min-h-[48px] py-1 transition-all ${
                isActive ? 'text-purple-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div
                className={`p-1 rounded-xl transition-all ${
                  isActive ? 'bg-purple-50 text-purple-600 scale-105' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 stroke-[2.2]" />
              </div>
              <span
                className={`text-[10px] tracking-tight truncate max-w-[68px] mt-0.5 ${
                  isActive ? 'font-bold text-purple-700' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* More Tab / Menu trigger */}
        <button
          onClick={onOpenMoreMenu}
          className={`flex flex-col items-center justify-center min-h-[48px] py-1 transition-all ${
            isMoreActive ? 'text-purple-600' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <div
            className={`p-1 rounded-xl transition-all ${
              isMoreActive ? 'bg-purple-50 text-purple-600 scale-105' : 'text-slate-400'
            }`}
          >
            <MoreHorizontal className="w-5 h-5 stroke-[2.2]" />
          </div>
          <span
            className={`text-[10px] tracking-tight truncate max-w-[68px] mt-0.5 ${
              isMoreActive ? 'font-bold text-purple-700' : 'font-medium'
            }`}
          >
            {t.navMore}
          </span>
        </button>
      </div>
    </nav>
  );
};

export const DesktopSidebar: React.FC<{
  currentTab: TabType;
  onChangeTab: (tab: TabType) => void;
  language: LanguageCode;
  mode: AppMode;
  onOpenPlans: () => void;
  isPremium: boolean;
}> = ({ currentTab, onChangeTab, language, mode, onOpenPlans, isPremium }) => {
  const t = getTranslation(language);
  const isShop = mode === 'shop';

  interface NavItem {
    id: TabType;
    label: string;
    icon: React.ElementType;
    badge?: string;
  }

  const shopNavItems: NavItem[] = [
    { id: 'home', label: t.navHome, icon: LayoutDashboard },
    { id: 'customers', label: t.navKhata, icon: Users2 },
    { id: 'suppliers', label: t.navSuppliers, icon: Truck },
    { id: 'billing', label: t.navBilling, icon: Receipt },
    { id: 'inventory', label: t.navInventory, icon: Boxes, badge: !isPremium ? 'PRO' : undefined },
    { id: 'cashbook', label: t.navCashbook, icon: Banknote },
    { id: 'expenses', label: t.navExpenses, icon: Wallet },
    { id: 'reports', label: t.navReports, icon: FileBarChart2 },
    { id: 'passbook', label: t.navPassbook, icon: BookOpen },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const personalNavItems: NavItem[] = [
    { id: 'p_home', label: t.navPersonalHome, icon: Home },
    { id: 'p_expenses', label: t.navPersonalExpenses, icon: Wallet },
    { id: 'p_reminders', label: t.navBillReminders, icon: Calendar },
    { id: 'p_lists', label: t.navShoppingLists, icon: ListTodo },
    { id: 'p_savings', label: t.navSavingsGoals, icon: Target },
    { id: 'p_calculators', label: t.navCalculators, icon: Calculator },
    { id: 'p_borrowed', label: t.navBorrowedLent, icon: Users },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const navItems: NavItem[] = isShop ? shopNavItems : personalNavItems;

  return (
    <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200/80 p-4 gap-1 shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="px-3 py-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
        <span>{isShop ? t.shopBusinessHeader : t.personalFinanceHeader}</span>
        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 font-bold">
          {isShop ? t.shopModeTitle : t.personalModeTitle}
        </span>
      </div>

      <nav className="flex flex-col gap-1 overflow-y-auto max-h-[calc(100vh-14rem)] pr-1">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChangeTab(item.id)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all text-left ${
                isActive
                  ? 'bg-gradient-to-r from-purple-50 to-indigo-50 text-purple-700 border border-purple-100 shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 ${
                    isActive ? 'text-purple-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-sm bg-purple-100 text-purple-800">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto pt-4 border-t border-slate-100">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-500/10 via-indigo-500/10 to-blue-500/10 border border-purple-100/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-900">KhataEasy Core</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              Offline First
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-1 leading-snug">
            {t.corePromise}
          </p>
          {!isPremium && (
            <button
              onClick={onOpenPlans}
              className="mt-3 w-full py-1.5 text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 rounded-lg hover:from-purple-700 hover:to-indigo-700 shadow-xs transition-all"
            >
              {t.upgradePremiumLabel}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
