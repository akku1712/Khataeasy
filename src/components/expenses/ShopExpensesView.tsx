/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Wallet,
  Plus,
  Calendar,
  CreditCard,
  Banknote,
  Smartphone,
  Landmark,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  Tag,
  X,
  FileBarChart2
} from 'lucide-react';
import {
  Bill,
  Product,
  Shop,
  ShopExpense,
  ShopExpenseCategory,
  UserProfile
} from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface ShopExpensesViewProps {
  user: UserProfile;
  shop: Shop;
  expenses: ShopExpense[];
  bills: Bill[];
  products: Product[];
  onAddExpense: (expense: Omit<ShopExpense, 'id' | 'createdAt'>) => void;
}

export const ShopExpensesView: React.FC<ShopExpensesViewProps> = ({
  user,
  shop,
  expenses,
  bills,
  products,
  onAddExpense,
}) => {
  const t = getTranslation(user.language);

  const [timeframe, setTimeframe] = useState<'month' | 'last30' | 'all'>('month');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [category, setCategory] = useState<ShopExpenseCategory>('Rent');
  const [amountRupees, setAmountRupees] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'BANK' | 'CARD'>('UPI');
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().slice(0, 10));

  // Filter expenses by timeframe
  const now = new Date();
  const currentMonthStr = now.toISOString().slice(0, 7); // YYYY-MM
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const filteredExpenses = expenses.filter(exp => {
    if (selectedCategory !== 'ALL' && exp.category !== selectedCategory) return false;
    if (timeframe === 'month') return exp.date.startsWith(currentMonthStr);
    if (timeframe === 'last30') return exp.date >= thirtyDaysAgo;
    return true;
  });

  const filteredBills = bills.filter(b => {
    if (timeframe === 'month') return b.date.startsWith(currentMonthStr);
    if (timeframe === 'last30') return b.date >= thirtyDaysAgo;
    return true;
  });

  // Financial calculations
  const totalExpensePaise = filteredExpenses.reduce((sum, e) => sum + e.amountPaise, 0);

  // Revenue from bills
  const totalSalesRevenuePaise = filteredBills.reduce((sum, b) => sum + b.finalAmountPaise, 0);

  // Estimated COGS from sold items (match against product purchase price)
  let estimatedCogsPaise = 0;
  filteredBills.forEach(b => {
    b.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId || p.name === item.productName);
      if (prod && prod.purchasePricePaise) {
        estimatedCogsPaise += prod.purchasePricePaise * item.quantity;
      } else {
        // Fallback default margin estimate (70% cost) if product purchase price unknown
        estimatedCogsPaise += Math.round(item.pricePaise * item.quantity * 0.7);
      }
    });
  });

  const grossProfitPaise = Math.max(0, totalSalesRevenuePaise - estimatedCogsPaise);
  const netOperatingResultPaise = grossProfitPaise - totalExpensePaise;
  const isNetProfit = netOperatingResultPaise >= 0;

  // Category breakdown
  const categoryTotals: Record<string, number> = {};
  filteredExpenses.forEach(exp => {
    categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + exp.amountPaise;
  });

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amountRupees) return;

    onAddExpense({
      shopId: shop.id,
      date: expenseDate,
      category,
      amountPaise: rupeesToPaise(Number(amountRupees)),
      description: description.trim() || undefined,
      paymentMethod,
    });

    setAmountRupees('');
    setDescription('');
    setIsAddOpen(false);
  };

  const categories: ShopExpenseCategory[] = [
    'Rent',
    'Electricity',
    'Water',
    'Staff salary',
    'Transport',
    'Maintenance',
    'Packaging',
    'Internet and phone',
    'Other',
  ];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Wallet className="w-6 h-6 text-purple-600" />
            Shop Expenses &amp; Profit Summary
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Categorize operational overheads and track honest net business earnings
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Timeframe selector */}
          <div className="flex p-1 bg-slate-100 rounded-2xl">
            <button
              onClick={() => setTimeframe('month')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                timeframe === 'month' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              This Month
            </button>
            <button
              onClick={() => setTimeframe('last30')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                timeframe === 'last30' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Last 30 Days
            </button>
            <button
              onClick={() => setTimeframe('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                timeframe === 'all' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              All Time
            </button>
          </div>

          <button
            onClick={() => setIsAddOpen(true)}
            className="py-2.5 px-4 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-purple-500/20 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Business Profit & Loss Overview Card */}
      <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-300">
              Estimated Net Operating Result ({timeframe === 'month' ? 'This Month' : timeframe === 'last30' ? '30 Days' : 'Overall'})
            </span>
            <div className="text-3xl sm:text-4xl font-black tracking-tight mt-1 tabular-nums flex items-center gap-2">
              <span className={isNetProfit ? 'text-emerald-400' : 'text-rose-400'}>
                {isNetProfit ? '+' : '-'}
                {formatCurrency(Math.abs(netOperatingResultPaise))}
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase ${
                  isNetProfit ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {isNetProfit ? 'Net Profit' : 'Operating Loss'}
              </span>
            </div>
          </div>

          <div className="text-right sm:text-right w-full sm:w-auto">
            <span className="text-xs text-slate-300 block">Total Overhead Expenses</span>
            <span className="text-lg font-bold text-rose-300 tabular-nums">
              {formatCurrency(totalExpensePaise)}
            </span>
          </div>
        </div>

        {/* Breakdown Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 text-xs">
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className="text-slate-400 text-[11px] block">Sales Revenue</span>
            <span className="text-sm font-black text-white tabular-nums mt-0.5 block">
              {formatCurrency(totalSalesRevenuePaise)}
            </span>
            <span className="text-[10px] text-slate-400">{filteredBills.length} POS bills</span>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className="text-slate-400 text-[11px] block">Cost of Goods (COGS)</span>
            <span className="text-sm font-black text-slate-200 tabular-nums mt-0.5 block">
              {formatCurrency(estimatedCogsPaise)}
            </span>
            <span className="text-[10px] text-slate-400">Inventory purchase cost</span>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className="text-slate-400 text-[11px] block">Gross Profit</span>
            <span className="text-sm font-black text-emerald-300 tabular-nums mt-0.5 block">
              {formatCurrency(grossProfitPaise)}
            </span>
            <span className="text-[10px] text-slate-400">Revenue minus COGS</span>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <span className="text-slate-400 text-[11px] block">Operating Expenses</span>
            <span className="text-sm font-black text-rose-300 tabular-nums mt-0.5 block">
              {formatCurrency(totalExpensePaise)}
            </span>
            <span className="text-[10px] text-slate-400">Rent, salary, power, etc.</span>
          </div>
        </div>
      </div>

      {/* Category Pills & Expense List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Category Breakdown (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
            <Tag className="w-4 h-4 text-purple-600" />
            Expenses by Category
          </h3>

          <div className="space-y-1.5">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`w-full p-2.5 rounded-2xl text-xs font-bold flex items-center justify-between transition-colors ${
                selectedCategory === 'ALL'
                  ? 'bg-purple-100 text-purple-900'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>All Categories</span>
              <span className="tabular-nums">{formatCurrency(totalExpensePaise)}</span>
            </button>

            {categories.map(cat => {
              const amount = categoryTotals[cat] || 0;
              if (amount === 0 && selectedCategory !== cat) return null;
              const isSel = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`w-full p-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between transition-colors ${
                    isSel
                      ? 'bg-purple-100 text-purple-900 font-bold'
                      : 'bg-slate-50/70 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{cat}</span>
                  <span className="tabular-nums font-bold text-slate-900">
                    {formatCurrency(amount)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Expense Records (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-bold text-base text-slate-900">
              Recorded Expenses ({filteredExpenses.length})
            </h2>
            <span className="text-xs text-slate-500">
              Total: {formatCurrency(totalExpensePaise)}
            </span>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <Wallet className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="font-semibold text-slate-600">No expenses recorded for this period</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Click "+ Add Expense" above to log rent, staff salaries, bills or maintenance.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredExpenses.map(exp => (
                <div key={exp.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {exp.category}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-full bg-slate-100 text-slate-700">
                        {exp.paymentMethod}
                      </span>
                    </div>
                    {exp.description && (
                      <p className="text-xs text-slate-600 truncate mt-0.5">{exp.description}</p>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {new Date(exp.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="font-black text-sm sm:text-base text-rose-600 tabular-nums">
                      -{formatCurrency(exp.amountPaise)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ADD EXPENSE MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateExpense}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Shop Expense</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as ShopExpenseCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                {categories.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (₹)
              </label>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Method
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'CASH' as const, label: 'Cash' },
                  { id: 'UPI' as const, label: 'UPI' },
                  { id: 'BANK' as const, label: 'Bank' },
                  { id: 'CARD' as const, label: 'Card' },
                ].map(pm => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      paymentMethod === pm.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
              {paymentMethod === 'CASH' && (
                <p className="text-[10px] text-emerald-600 font-semibold mt-1">
                  ✓ Will also be automatically recorded in Daily Cashbook as Cash Out.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={e => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description / Notes
              </label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. October shop rent paid to landlord"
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
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
