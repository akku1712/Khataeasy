/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  UserPlus,
  ArrowUpRight,
  ArrowDownLeft,
  Truck,
  Receipt,
  FileBarChart,
  AlertCircle,
  Calendar,
  Clock,
  Phone,
  Mic,
  Sparkles
} from 'lucide-react';
import { Customer, CustomerTransaction, Supplier, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface HomeDashboardProps {
  user: UserProfile;
  customers: Customer[];
  suppliers: Supplier[];
  transactions: CustomerTransaction[];
  onAddCustomer: () => void;
  onAddUdhaar: () => void;
  onAddJama: () => void;
  onAddSupplier: () => void;
  onOpenBilling: () => void;
  onAddStock: () => void;
  onRecordExpense: () => void;
  onViewReports: () => void;
  onSelectCustomer: (customer: Customer) => void;
  onViewAllCustomers: () => void;
  onSendReminder: (customer: Customer) => void;
  onOpenVoiceEntry?: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  customers,
  suppliers,
  transactions,
  onAddCustomer,
  onAddUdhaar,
  onAddJama,
  onAddSupplier,
  onOpenBilling,
  onAddStock,
  onRecordExpense,
  onViewReports,
  onSelectCustomer,
  onViewAllCustomers,
  onSendReminder,
  onOpenVoiceEntry,
}) => {
  const t = getTranslation(user.language);

  // 1. Calculate Customer Outstanding: sum of all positive balances (money customers owe us)
  const totalCustomerOwedPaise = customers.reduce((sum, c) => {
    return c.currentBalancePaise > 0 ? sum + c.currentBalancePaise : sum;
  }, 0);

  // Customer advances (negative balances, where shop owes customer)
  const totalCustomerAdvancePaise = customers.reduce((sum, c) => {
    return c.currentBalancePaise < 0 ? sum + Math.abs(c.currentBalancePaise) : sum;
  }, 0);

  // 2. Calculate Supplier Payables: sum of supplier balances (what shop owes suppliers)
  const totalSupplierPayablePaise = suppliers.reduce((sum, s) => {
    return s.currentBalancePaise > 0 ? sum + s.currentBalancePaise : sum;
  }, 0);

  // 3. Today's Transactions
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTransactions = transactions.filter(tx => tx.date.startsWith(todayStr));

  const todayReceivedPaise = todayTransactions
    .filter(tx => tx.type === 'JAMA')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const todayGivenPaise = todayTransactions
    .filter(tx => tx.type === 'UDHAAR')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  // 4. Overdue customers list
  const overdueCustomers = customers.filter(c => {
    if (!c.dueDate || c.currentBalancePaise <= 0) return false;
    return new Date(c.dueDate) < new Date(todayStr);
  });

  const dueTodayCustomers = customers.filter(c => {
    if (!c.dueDate || c.currentBalancePaise <= 0) return false;
    return c.dueDate === todayStr;
  });

  // Recent 6 transactions
  const recentTransactions = transactions.slice(0, 6);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      {/* OVERDUE NOTICE BANNER (if any) */}
      {overdueCustomers.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-800 shrink-0">
              <AlertCircle className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="font-bold text-sm text-amber-900">
                {overdueCustomers.length} {t.overdueCustomers}
              </div>
              <div className="text-xs text-amber-700">
                Total pending overdue: {formatCurrency(overdueCustomers.reduce((acc, c) => acc + c.currentBalancePaise, 0))}
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              if (overdueCustomers[0]) onSelectCustomer(overdueCustomers[0]);
            }}
            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-amber-900 bg-amber-200/80 hover:bg-amber-300 transition-colors shrink-0"
          >
            Review &amp; Remind
          </button>
        </div>
      )}

      {/* TOP SUMMARY CARDS (Soft Gradients, High Contrast, Large Readable Text) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {/* Card 1: You'll Get (Customer Credit) */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-purple-600 via-indigo-600 to-purple-800 text-white shadow-md shadow-purple-600/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between text-purple-100 text-xs font-semibold uppercase tracking-wider">
            <span>{t.youWillGet} (Udhaar)</span>
            <div className="p-1.5 rounded-full bg-white/15 text-white">
              <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
            {formatCurrency(totalCustomerOwedPaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-purple-200 font-medium">
            <span>{customers.filter(c => c.currentBalancePaise > 0).length} customers owe money</span>
            <button
              onClick={onViewAllCustomers}
              className="underline text-white font-semibold hover:text-purple-100"
            >
              View list &rarr;
            </button>
          </div>
        </div>

        {/* Card 2: You'll Give (Supplier Payables) */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-800 text-white shadow-md shadow-emerald-600/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between text-emerald-100 text-xs font-semibold uppercase tracking-wider">
            <span>{t.youWillGive} (Suppliers)</span>
            <div className="p-1.5 rounded-full bg-white/15 text-white">
              <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
            {formatCurrency(totalSupplierPayablePaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-emerald-200 font-medium">
            <span>{suppliers.length} active suppliers</span>
            <span className="text-white/80 font-normal">Separate ledger</span>
          </div>
        </div>

        {/* Card 3: Today's Summary */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
            <span>{t.todaySummary}</span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="grid grid-cols-2 gap-3 mt-3">
            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <span className="text-[11px] font-bold text-emerald-800 block">{t.todayReceived} (Jama)</span>
              <span className="text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatCurrency(todayReceivedPaise)}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-100">
              <span className="text-[11px] font-bold text-rose-800 block">{t.todayGiven} (Udhaar)</span>
              <span className="text-lg font-extrabold text-rose-700 tabular-nums">
                {formatCurrency(todayGivenPaise)}
              </span>
            </div>
          </div>
          <div className="mt-3 text-[11px] text-slate-400 flex items-center justify-between">
            <span>{todayTransactions.length} entries recorded today</span>
            <span className="text-emerald-700 font-bold">100% saved offline</span>
          </div>
        </div>
      </div>

      {/* PROMINENT NON-GENERATIVE VOICE KHATA BAR */}
      {onOpenVoiceEntry && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md shadow-purple-600/15">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center text-white shrink-0">
              <Mic className="w-6 h-6 animate-pulse text-amber-300" />
            </div>
            <div>
              <div className="font-extrabold text-sm sm:text-base flex items-center gap-2 justify-center sm:justify-start">
                <span>Bol Kar Khata Likhein (Voice Khata)</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/20 text-white">
                  8 Languages
                </span>
              </div>
              <p className="text-xs text-purple-200 mt-0.5">
                Speak in your mother tongue: "Ramesh ko 500 udhaar" or "Suresh se 1200 jama"
              </p>
            </div>
          </div>
          <button
            onClick={onOpenVoiceEntry}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-black text-purple-900 bg-amber-300 hover:bg-amber-400 shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
          >
            <Mic className="w-4 h-4" />
            <span>Record by Voice</span>
          </button>
        </div>
      )}

      {/* LARGE ACTION BUTTONS (6 Large accessible buttons) */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 px-1">
          {t.quickActions}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* Action 1: Give Credit */}
          <button
            onClick={onAddUdhaar}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-rose-200/80 hover:border-rose-300 hover:bg-rose-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="mt-2 text-xs font-bold text-rose-800 text-center leading-tight">
              {t.addUdhaar}
            </span>
          </button>

          {/* Action 2: Take Payment */}
          <button
            onClick={onAddJama}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-emerald-200/80 hover:border-emerald-300 hover:bg-emerald-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
            </div>
            <span className="mt-2 text-xs font-bold text-emerald-800 text-center leading-tight">
              {t.addJama}
            </span>
          </button>

          {/* Action 3: Create Bill (POS) */}
          <button
            onClick={onOpenBilling}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-purple-300 hover:bg-purple-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Receipt className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="mt-2 text-xs font-bold text-slate-800 text-center leading-tight">
              Create Bill (POS)
            </span>
          </button>

          {/* Action 4: Add Stock / Inventory */}
          <button
            onClick={onAddStock}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-teal-300 hover:bg-teal-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Truck className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="mt-2 text-xs font-bold text-slate-800 text-center leading-tight">
              Add Stock
            </span>
          </button>

          {/* Action 5: Record Expense */}
          <button
            onClick={onRecordExpense}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-indigo-300 hover:bg-indigo-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <UserPlus className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="mt-2 text-xs font-bold text-slate-800 text-center leading-tight">
              Record Expense
            </span>
          </button>

          {/* Action 6: View Reports */}
          <button
            onClick={onViewReports}
            className="flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/90 hover:border-amber-300 hover:bg-amber-50/50 shadow-xs active:scale-[0.98] transition-all group min-h-[96px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform">
              <FileBarChart className="w-5 h-5 stroke-[2.2]" />
            </div>
            <span className="mt-2 text-xs font-bold text-slate-800 text-center leading-tight">
              {t.viewReports}
            </span>
          </button>
        </div>
      </div>

      {/* RECENT TRANSACTIONS FEED */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-600" />
            <h2 className="text-base font-bold text-slate-900">
              {t.recentTransactions}
            </h2>
          </div>
          <button
            onClick={onViewAllCustomers}
            className="text-xs font-semibold text-purple-700 hover:text-purple-900"
          >
            View Khata &rarr;
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-xs">
            {t.noTransactions}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTransactions.map(tx => {
              const cust = customers.find(c => c.id === tx.customerId);
              const isUdhaar = tx.type === 'UDHAAR';
              return (
                <div
                  key={tx.id}
                  onClick={() => cust && onSelectCustomer(cust)}
                  className="py-3 sm:py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 px-2 rounded-xl cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isUdhaar
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isUdhaar ? (
                        <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">
                        {cust?.name || 'Customer'}
                      </div>
                      <div className="text-xs text-slate-500 truncate max-w-[220px] sm:max-w-md">
                        {tx.description || (isUdhaar ? 'Credit given' : 'Payment received')}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm sm:text-base font-extrabold tabular-nums ${
                        isUdhaar ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {isUdhaar ? '-' : '+'} {formatCurrency(tx.amountPaise)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {tx.date} · {tx.paymentMode || 'CASH'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* QUICK CUSTOMER OVERDUE / DUE TODAY CARDS */}
      {(dueTodayCustomers.length > 0 || overdueCustomers.length > 0) && (
        <div className="bg-slate-50 rounded-3xl p-5 border border-slate-200/80">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
            Immediate Follow-ups
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[...dueTodayCustomers, ...overdueCustomers].slice(0, 4).map(cust => (
              <div
                key={cust.id}
                className="p-3.5 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between gap-2 shadow-xs"
              >
                <div>
                  <div className="font-bold text-sm text-slate-900">{cust.name}</div>
                  <div className="text-xs text-rose-600 font-semibold tabular-nums">
                    {formatCurrency(cust.currentBalancePaise)} due
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {cust.dueDate ? `Due: ${cust.dueDate}` : 'No due date'}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`tel:${cust.phoneNumber}`}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                    title="Call"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => onSendReminder(cust)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-100 hover:bg-purple-200 text-purple-800 transition-colors"
                  >
                    Remind
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
