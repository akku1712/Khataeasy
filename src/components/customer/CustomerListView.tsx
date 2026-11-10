/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Search,
  UserPlus,
  Phone,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  Filter,
  Calendar,
  AlertCircle,
  FileText
} from 'lucide-react';
import { Customer, UserProfile } from '../../types';
import { formatCurrency } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface CustomerListViewProps {
  user: UserProfile;
  customers: Customer[];
  onSelectCustomer: (customer: Customer) => void;
  onAddCustomer: () => void;
  onSendReminder: (customer: Customer) => void;
  onViewReports?: () => void;
  onExportAllCsv?: () => void;
}

type FilterType = 'all' | 'you_get' | 'you_give' | 'overdue' | 'settled';

export const CustomerListView: React.FC<CustomerListViewProps> = ({
  user,
  customers,
  onSelectCustomer,
  onAddCustomer,
  onSendReminder,
  onViewReports,
  onExportAllCsv,
}) => {
  const t = getTranslation(user.language);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  const todayStr = new Date().toISOString().slice(0, 10);

  const filtered = customers.filter(c => {
    // Search filter
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phoneNumber.includes(searchTerm);

    if (!matchesSearch) return false;

    // Category filter
    if (filter === 'you_get') return c.currentBalancePaise > 0;
    if (filter === 'you_give') return c.currentBalancePaise < 0;
    if (filter === 'overdue') {
      return (
        c.currentBalancePaise > 0 &&
        c.dueDate &&
        new Date(c.dueDate) < new Date(todayStr)
      );
    }
    if (filter === 'settled') return c.currentBalancePaise === 0;
    return true;
  });

  // Calculate totals
  const totalYouGetPaise = customers
    .filter(c => c.currentBalancePaise > 0)
    .reduce((sum, c) => sum + c.currentBalancePaise, 0);

  const totalYouGivePaise = customers
    .filter(c => c.currentBalancePaise < 0)
    .reduce((sum, c) => sum + Math.abs(c.currentBalancePaise), 0);

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{t.navKhata}</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
              {customers.length} total
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs mt-1">
            <span className="text-rose-600 font-bold">
              {t.youWillGet}: {formatCurrency(totalYouGetPaise)}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-600 font-bold">
              {t.youWillGive}: {formatCurrency(totalYouGivePaise)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onViewReports || onExportAllCsv}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            title="View & Print Customer PDF Reports"
          >
            <FileText className="w-4 h-4 text-purple-600" />
            <span className="hidden sm:inline">PDF Reports</span>
          </button>

          <button
            onClick={onAddCustomer}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-xs transition-all shrink-0 min-h-[42px]"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.addCustomer}</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder={t.search}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 transition-all shadow-2xs"
          />
        </div>

        {/* Filter Segmented Buttons */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'all'
                ? 'bg-purple-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.all} ({customers.length})
          </button>

          <button
            onClick={() => setFilter('you_get')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'you_get'
                ? 'bg-purple-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.youWillGet}
          </button>

          <button
            onClick={() => setFilter('overdue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'overdue'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Overdue
          </button>

          <button
            onClick={() => setFilter('you_give')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              filter === 'you_give'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Advance
          </button>
        </div>
      </div>

      {/* Customer Cards List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200/80 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No customers found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Add your first customer to start tracking Udhaar (credit) and Jama (payments).
            </p>
            <button
              onClick={onAddCustomer}
              className="mt-4 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold shadow-xs hover:bg-purple-700 transition-colors"
            >
              {t.addCustomer}
            </button>
          </div>
        ) : (
          filtered.map(cust => {
            const isOwed = cust.currentBalancePaise > 0;
            const isAdvance = cust.currentBalancePaise < 0;
            const isSettled = cust.currentBalancePaise === 0;

            const isOverdue =
              isOwed &&
              cust.dueDate &&
              new Date(cust.dueDate) < new Date(todayStr);

            return (
              <div
                key={cust.id}
                onClick={() => onSelectCustomer(cust)}
                className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-purple-300 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 group"
              >
                {/* Left: Avatar & Customer info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-100 to-indigo-100 text-purple-700 flex items-center justify-center font-bold text-base shrink-0 border border-purple-200/60">
                    {cust.name.slice(0, 1).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-slate-900 group-hover:text-purple-700 transition-colors truncate">
                        {cust.name}
                      </h3>
                      {isOverdue && (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-rose-100 text-rose-800 shrink-0">
                          <AlertCircle className="w-2.5 h-2.5" />
                          Overdue
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>{cust.phoneNumber}</span>
                      {cust.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-500">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {cust.dueDate}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Balance & Quick Actions */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div
                      className={`text-base font-extrabold tabular-nums ${
                        isOwed
                          ? 'text-rose-600'
                          : isAdvance
                          ? 'text-emerald-600'
                          : 'text-slate-600'
                      }`}
                    >
                      {formatCurrency(cust.currentBalancePaise)}
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {isOwed ? t.youWillGet : isAdvance ? t.youWillGive : 'Settled'}
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    <a
                      href={`tel:${cust.phoneNumber}`}
                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
                      title="Call Customer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>

                    {isOwed && (
                      <button
                        onClick={() => onSendReminder(cust)}
                        className="w-8 h-8 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 flex items-center justify-center transition-colors"
                        title="Send Payment Reminder (WhatsApp/SMS)"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
