/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  CheckCircle2,
  ListTodo,
  Target,
  Calculator,
  Users,
  Plus
} from 'lucide-react';
import {
  BillReminder,
  PersonalTransaction,
  SavingsGoal,
  UserProfile
} from '../../types';
import { formatCurrency } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface PersonalDashboardProps {
  user: UserProfile;
  transactions: PersonalTransaction[];
  reminders: BillReminder[];
  savingsGoals: SavingsGoal[];
  onOpenAddExpense: () => void;
  onOpenAddIncome: () => void;
  onNavigateTab: (tab: any) => void;
  onMarkBillPaid: (id: string) => void;
}

export const PersonalDashboard: React.FC<PersonalDashboardProps> = ({
  user,
  transactions,
  reminders,
  savingsGoals,
  onOpenAddExpense,
  onOpenAddIncome,
  onNavigateTab,
  onMarkBillPaid,
}) => {
  const t = getTranslation(user.language);

  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const thisMonthTxs = transactions.filter(tx => tx.date.startsWith(currentMonthStr));

  const monthlyIncomePaise = thisMonthTxs
    .filter(tx => tx.type === 'INCOME')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const monthlyExpensePaise = thisMonthTxs
    .filter(tx => tx.type === 'EXPENSE')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const netSavingsPaise = monthlyIncomePaise - monthlyExpensePaise;

  // Monthly Budget (demo standard ₹40,000 or user set)
  const monthlyBudgetPaise = 4000000;
  const budgetUsagePercent = Math.min(100, Math.round((monthlyExpensePaise / monthlyBudgetPaise) * 100));

  // Upcoming bills due in next 10 days
  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingBills = reminders
    .filter(r => !r.isPaid)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);

  const recentTxs = transactions.slice(0, 5);

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Banner & Quick Entry Shortcuts */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold text-purple-700 uppercase tracking-wider">
            {t.personalFinanceHeader}
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {t.namasteGreeting}, {user.name}
          </h1>
          <p className="text-xs text-slate-500">
            {t.personalDashboardSub}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={onOpenAddExpense}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addExpenseBtn}</span>
          </button>
          <button
            onClick={onOpenAddIncome}
            className="flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addIncomeBtn}</span>
          </button>
        </div>
      </div>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Monthly Income */}
        <div className="p-4 sm:p-5 rounded-3xl bg-emerald-500 text-white shadow-xs space-y-1">
          <div className="flex items-center justify-between text-emerald-100 text-xs font-semibold uppercase">
            <span>{t.thisMonthIncome}</span>
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
            +{formatCurrency(monthlyIncomePaise)}
          </div>
          <span className="text-[11px] text-emerald-100/90 block">
            {t.incomeSub}
          </span>
        </div>

        {/* Monthly Expenses */}
        <div className="p-4 sm:p-5 rounded-3xl bg-rose-500 text-white shadow-xs space-y-1">
          <div className="flex items-center justify-between text-rose-100 text-xs font-semibold uppercase">
            <span>{t.thisMonthExpense}</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
            -{formatCurrency(monthlyExpensePaise)}
          </div>
          <span className="text-[11px] text-rose-100/90 block">
            {t.expenseSub}
          </span>
        </div>

        {/* Net Savings & Budget */}
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-purple-700 to-indigo-800 text-white shadow-xs space-y-1">
          <div className="flex items-center justify-between text-purple-200 text-xs font-semibold uppercase">
            <span>{t.netSavings}</span>
            <Wallet className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
            {formatCurrency(netSavingsPaise)}
          </div>
          <span className="text-[11px] text-purple-200/90 block">
            {t.netSavingsSub}
          </span>
        </div>
      </div>

      {/* Monthly Budget Progress Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-800">
            {t.monthlyHouseholdBudget}: {formatCurrency(monthlyBudgetPaise)}
          </span>
          <span className="font-black text-slate-900 tabular-nums">
            {budgetUsagePercent}% {t.spentLabel} ({formatCurrency(monthlyExpensePaise)})
          </span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              budgetUsagePercent > 90
                ? 'bg-rose-500'
                : budgetUsagePercent > 75
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${budgetUsagePercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>{t.safeSpendingRange}</span>
          <span>
            {formatCurrency(Math.max(0, monthlyBudgetPaise - monthlyExpensePaise))} {t.remainingLabel}
          </span>
        </div>
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <button
          onClick={onOpenAddExpense}
          className="p-4 rounded-3xl bg-rose-50 hover:bg-rose-100 border border-rose-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-xs">
            <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-rose-900">{t.addExpenseBtn}</span>
          <span className="text-[10px] text-rose-600">{t.addExpenseSub}</span>
        </button>

        <button
          onClick={onOpenAddIncome}
          className="p-4 rounded-3xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-xs">
            <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-emerald-900">{t.addIncomeBtn}</span>
          <span className="text-[10px] text-emerald-600">{t.addIncomeSub}</span>
        </button>

        <button
          onClick={() => onNavigateTab('reminders')}
          className="p-4 rounded-3xl bg-amber-50 hover:bg-amber-100 border border-amber-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs">
            <Calendar className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-amber-900">{t.billDueDatesBtn}</span>
          <span className="text-[10px] text-amber-600">{t.billDueDatesSub}</span>
        </button>

        <button
          onClick={() => onNavigateTab('lists')}
          className="p-4 rounded-3xl bg-blue-50 hover:bg-blue-100 border border-blue-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-blue-500 text-white flex items-center justify-center shadow-xs">
            <ListTodo className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-blue-900">{t.shoppingListsBtn}</span>
          <span className="text-[10px] text-blue-600">{t.shoppingListsSub}</span>
        </button>

        <button
          onClick={() => onNavigateTab('borrowed')}
          className="p-4 rounded-3xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-indigo-500 text-white flex items-center justify-center shadow-xs">
            <Users className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-indigo-900">{t.lentBorrowedBtn}</span>
          <span className="text-[10px] text-indigo-600">{t.lentBorrowedSub}</span>
        </button>

        <button
          onClick={() => onNavigateTab('calculators')}
          className="p-4 rounded-3xl bg-purple-50 hover:bg-purple-100 border border-purple-200/60 flex flex-col items-center justify-center text-center gap-1.5 transition-all group"
        >
          <div className="w-10 h-10 rounded-2xl bg-purple-500 text-white flex items-center justify-center shadow-xs">
            <Calculator className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-bold text-purple-900">{t.calculatorsBtn}</span>
          <span className="text-[10px] text-purple-600">{t.calculatorsSub}</span>
        </button>
      </div>

      {/* 2-Column Section: Upcoming Bills & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Upcoming Bills (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-sm text-slate-900">{t.upcomingBillReminders}</h3>
            </div>
            <button
              onClick={() => onNavigateTab('reminders')}
              className="text-xs font-bold text-purple-600 hover:text-purple-800"
            >
              {t.viewAll}
            </button>
          </div>

          {upcomingBills.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {t.noPendingBills}
            </div>
          ) : (
            <div className="space-y-2">
              {upcomingBills.map(bill => (
                <div
                  key={bill.id}
                  className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-xs sm:text-sm text-slate-900 block truncate">
                      {bill.title}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {t.dueLabel}: {bill.dueDate} • {bill.category}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-xs sm:text-sm text-slate-900 tabular-nums">
                      {formatCurrency(bill.amountPaise || 0)}
                    </div>
                    <button
                      onClick={() => onMarkBillPaid(bill.id)}
                      className="text-[10px] font-bold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-2 py-0.5 rounded-full mt-0.5"
                    >
                      {t.markPaid}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Recent Transactions (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-bold text-sm text-slate-900">{t.recentPersonalEntries}</h3>
            <button
              onClick={() => onNavigateTab('expenses')}
              className="text-xs font-bold text-purple-600 hover:text-purple-800"
            >
              {t.seeAll}
            </button>
          </div>

          {recentTxs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {t.noPersonalRecords}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTxs.map(tx => {
                const isInc = tx.type === 'INCOME';
                return (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isInc ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {isInc ? (
                          <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-xs sm:text-sm text-slate-900 block truncate">
                          {tx.category}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {tx.description ? `${tx.description} • ` : ''}
                          {tx.date}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-black text-xs sm:text-sm tabular-nums ${
                          isInc ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isInc ? '+' : '-'}
                        {formatCurrency(tx.amountPaise)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
