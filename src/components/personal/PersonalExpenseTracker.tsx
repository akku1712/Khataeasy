/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Wallet,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Filter,
  Trash2,
  X,
  Tag,
  SlidersHorizontal
} from 'lucide-react';
import {
  PersonalExpenseCategory,
  PersonalIncomeCategory,
  PersonalTransaction,
  UserProfile
} from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface PersonalExpenseTrackerProps {
  user: UserProfile;
  transactions: PersonalTransaction[];
  onAddTransaction: (tx: Omit<PersonalTransaction, 'id' | 'createdAt'>) => void;
  onDeleteTransaction: (id: string) => void;
}

export const PersonalExpenseTracker: React.FC<PersonalExpenseTrackerProps> = ({
  user,
  transactions,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  const t = getTranslation(user.language);

  const [activeTab, setActiveTab] = useState<'ALL' | 'EXPENSE' | 'INCOME'>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toISOString().slice(0, 7));

  // Add Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [category, setCategory] = useState<string>('Groceries');
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [txDate, setTxDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Filtered
  const filteredTxs = transactions.filter(tx => {
    if (!tx.date.startsWith(selectedMonth)) return false;
    if (activeTab !== 'ALL' && tx.type !== activeTab) return false;
    return true;
  });

  const monthIncomePaise = transactions
    .filter(tx => tx.date.startsWith(selectedMonth) && tx.type === 'INCOME')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const monthExpensePaise = transactions
    .filter(tx => tx.date.startsWith(selectedMonth) && tx.type === 'EXPENSE')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const monthSavingsPaise = monthIncomePaise - monthExpensePaise;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amountRupees) return;

    onAddTransaction({
      userId: user.id,
      date: txDate,
      type: txType,
      category: category as any,
      amountPaise: rupeesToPaise(Number(amountRupees)),
      paymentMethod: 'UPI',
      description: description.trim() || undefined,
    });

    setAmountRupees('');
    setDescription('');
    setIsAddOpen(false);
  };

  const expenseCategories: PersonalExpenseCategory[] = [
    'Groceries',
    'Rent',
    'Electricity',
    'Water',
    'Mobile recharge',
    'Internet',
    'Education',
    'Healthcare',
    'Transport',
    'Fuel',
    'Shopping',
    'Dining',
    'Entertainment',
    'Investments',
    'Other',
  ];

  const incomeCategories: PersonalIncomeCategory[] = [
    'Salary',
    'Business',
    'Freelance',
    'Investments',
    'Gift',
    'Other',
  ];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Wallet className="w-6 h-6 text-purple-600" />
            Family &amp; Personal Expenses
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Categorized daily income, household spending &amp; cashflow overview
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Month selector */}
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-2xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none shadow-xs"
          />

          <button
            onClick={() => {
              setTxType('EXPENSE');
              setCategory('Groceries');
              setIsAddOpen(true);
            }}
            className="py-2.5 px-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-purple-500/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Month Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Month's Income</span>
            <div className="text-xl font-black text-emerald-600 tabular-nums">
              +{formatCurrency(monthIncomePaise)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Month's Expenses</span>
            <div className="text-xl font-black text-rose-600 tabular-nums">
              -{formatCurrency(monthExpensePaise)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 uppercase">Net Balance</span>
            <div
              className={`text-xl font-black tabular-nums ${
                monthSavingsPaise >= 0 ? 'text-purple-700' : 'text-rose-600'
              }`}
            >
              {formatCurrency(monthSavingsPaise)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Wallet className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl max-w-xs">
        <button
          onClick={() => setActiveTab('ALL')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'ALL' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          All
        </button>
        <button
          onClick={() => setActiveTab('EXPENSE')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'EXPENSE' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Expenses Only
        </button>
        <button
          onClick={() => setActiveTab('INCOME')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'INCOME' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Income Only
        </button>
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="font-bold text-base text-slate-900">
            Records for {selectedMonth} ({filteredTxs.length})
          </h2>
          <span className="text-xs text-slate-500">Instant offline saving</span>
        </div>

        {filteredTxs.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Wallet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600">No records found for this period</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap "+ Add Entry" to record your grocery, petrol, salary or bill expense.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTxs.map(tx => {
              const isInc = tx.type === 'INCOME';
              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        isInc ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isInc ? (
                        <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-sm text-slate-900 block truncate">
                        {tx.category}
                      </span>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5">
                        {tx.description && <span className="truncate">{tx.description} •</span>}
                        <span>
                          {new Date(tx.date).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`font-black text-sm sm:text-base tabular-nums ${
                        isInc ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isInc ? '+' : '-'}
                      {formatCurrency(tx.amountPaise)}
                    </span>
                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      className="p-1 rounded-lg text-slate-300 hover:text-rose-600 transition-colors"
                      title="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ADD ENTRY MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Personal Record</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Type selector */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setTxType('EXPENSE');
                  setCategory('Groceries');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  txType === 'EXPENSE' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Expense (-)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('INCOME');
                  setCategory('Salary');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  txType === 'INCOME' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Income (+)
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={amountRupees}
                onChange={e => setAmountRupees(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                {txType === 'EXPENSE'
                  ? expenseCategories.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))
                  : incomeCategories.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={e => setTxDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Vegetables from Sunday rythu bazaar"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
