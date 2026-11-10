/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Banknote,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Calendar,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  X,
  Clock,
  Sparkles,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import {
  CashbookCategory,
  CashbookEntry,
  DailyCashSummary,
  Shop,
  UserProfile
} from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface DailyCashbookViewProps {
  user: UserProfile;
  shop: Shop;
  cashbookEntries: CashbookEntry[];
  cashSummaries: DailyCashSummary[];
  onAddEntry: (entry: Omit<CashbookEntry, 'id' | 'createdAt'>) => void;
  onUpdateSummary: (summary: DailyCashSummary) => void;
}

export const DailyCashbookView: React.FC<DailyCashbookViewProps> = ({
  user,
  shop,
  cashbookEntries,
  cashSummaries,
  onAddEntry,
  onUpdateSummary,
}) => {
  const t = getTranslation(user.language);

  // Selected Date (defaults to today)
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Modals
  const [isAddEntryOpen, setIsAddEntryOpen] = useState(false);
  const [entryType, setEntryType] = useState<'CASH_IN' | 'CASH_OUT'>('CASH_IN');
  const [entryCategory, setEntryCategory] = useState<CashbookCategory>('OTHER_IN');
  const [entryAmountRupees, setEntryAmountRupees] = useState('');
  const [entryDescription, setEntryDescription] = useState('');

  // Daily Summary data for selected date
  const existingSummary = cashSummaries.find(s => s.date === selectedDate);
  const [openingCashInput, setOpeningCashInput] = useState<string>(
    existingSummary ? String(paiseToRupees(existingSummary.openingCashPaise)) : '0'
  );
  const [actualCashInput, setActualCashInput] = useState<string>(
    existingSummary && existingSummary.actualClosingPaise !== undefined
      ? String(paiseToRupees(existingSummary.actualClosingPaise))
      : ''
  );

  // Filter entries for selected date
  const dayEntries = cashbookEntries.filter(e => e.date === selectedDate);

  const totalCashInPaise = dayEntries
    .filter(e => e.type === 'CASH_IN')
    .reduce((sum, e) => sum + e.amountPaise, 0);

  const totalCashOutPaise = dayEntries
    .filter(e => e.type === 'CASH_OUT')
    .reduce((sum, e) => sum + e.amountPaise, 0);

  const openingPaise = rupeesToPaise(Number(openingCashInput) || 0);
  const expectedClosingPaise = openingPaise + totalCashInPaise - totalCashOutPaise;

  const actualCountedPaise = actualCashInput !== '' ? rupeesToPaise(Number(actualCashInput) || 0) : null;
  const differencePaise = actualCountedPaise !== null ? actualCountedPaise - expectedClosingPaise : null;

  const [savedToast, setSavedToast] = useState(false);

  const handleSaveCashCount = () => {
    onUpdateSummary({
      date: selectedDate,
      openingCashPaise: openingPaise,
      cashReceivedPaise: totalCashInPaise,
      cashPaidPaise: totalCashOutPaise,
      expectedClosingPaise,
      actualClosingPaise: actualCountedPaise !== null ? actualCountedPaise : undefined,
      differencePaise: differencePaise !== null ? differencePaise : undefined,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryAmountRupees || !entryDescription.trim()) return;

    onAddEntry({
      shopId: shop.id,
      date: selectedDate,
      type: entryType,
      category: entryCategory,
      amountPaise: rupeesToPaise(Number(entryAmountRupees)),
      description: entryDescription.trim(),
    });

    setEntryAmountRupees('');
    setEntryDescription('');
    setIsAddEntryOpen(false);
  };

  const getCategoryLabel = (cat: CashbookCategory) => {
    switch (cat) {
      case 'CASH_SALE':
        return 'Cash Sale (POS Bill)';
      case 'CUSTOMER_JAMA':
        return 'Customer Payment (Jama)';
      case 'SUPPLIER_PAYMENT':
        return 'Supplier Cash Paid';
      case 'SHOP_EXPENSE':
        return 'Shop Cash Expense';
      case 'OTHER_IN':
        return 'Other Cash In';
      case 'OTHER_OUT':
        return 'Other Cash Out';
      default:
        return cat;
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header & Date Picker */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Banknote className="w-6 h-6 text-emerald-600" />
            Daily Cashbook (Rojmel)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track drawer cash in &amp; out, sales, jama, expenses and daily closing verification
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-xs">
            <Calendar className="w-4 h-4 text-purple-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer"
            />
          </div>
          <button
            onClick={() => {
              setEntryType('CASH_IN');
              setEntryCategory('OTHER_IN');
              setIsAddEntryOpen(true);
            }}
            className="py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-500/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Entry
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Opening Cash */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Opening Drawer Cash
          </span>
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-bold text-lg">₹</span>
            <input
              type="number"
              value={openingCashInput}
              onChange={e => setOpeningCashInput(e.target.value)}
              placeholder="0"
              className="text-xl sm:text-2xl font-black text-slate-900 w-full focus:outline-none focus:border-b-2 border-purple-500 bg-transparent"
            />
          </div>
          <span className="text-[10px] text-slate-400">Cash in drawer at start of day</span>
        </div>

        {/* Cash In */}
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs space-y-1">
          <div className="flex items-center justify-between text-emerald-100 text-xs font-semibold uppercase">
            <span>Total Cash In</span>
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            +{formatCurrency(totalCashInPaise)}
          </div>
          <span className="text-[10px] text-emerald-100/90 block">
            Sales, Customer Jama &amp; Deposits
          </span>
        </div>

        {/* Cash Out */}
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs space-y-1">
          <div className="flex items-center justify-between text-rose-100 text-xs font-semibold uppercase">
            <span>Total Cash Out</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums">
            -{formatCurrency(totalCashOutPaise)}
          </div>
          <span className="text-[10px] text-rose-100/90 block">
            Expenses, Supplier Cash &amp; Payouts
          </span>
        </div>

        {/* Expected Closing */}
        <div className="p-4 sm:p-5 rounded-3xl bg-purple-900 text-white shadow-xs space-y-1">
          <span className="text-purple-200 text-xs font-semibold uppercase block">
            Expected Closing Cash
          </span>
          <div className="text-xl sm:text-2xl font-black tracking-tight text-purple-100 tabular-nums">
            {formatCurrency(expectedClosingPaise)}
          </div>
          <span className="text-[10px] text-purple-300 block">
            Opening ({formatCurrency(openingPaise)}) + In - Out
          </span>
        </div>
      </div>

      {/* Cash Verification Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-3">
        <h3 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Daily Cash Drawer Count &amp; Reconciliation
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 block">
              Actual Cash Physically Counted (₹)
            </label>
            <input
              type="number"
              value={actualCashInput}
              onChange={e => setActualCashInput(e.target.value)}
              placeholder="Enter physically counted cash"
              className="w-full px-3 py-2 text-sm font-bold rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 block">
              Discrepancy / Difference
            </label>
            <div
              className={`px-3 py-2 text-sm font-black rounded-2xl border ${
                differencePaise === null
                  ? 'bg-slate-50 text-slate-400 border-slate-200'
                  : differencePaise === 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : differencePaise > 0
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {differencePaise === null
                ? 'Enter count to compare'
                : differencePaise === 0
                ? 'Perfect Match (₹0)'
                : differencePaise > 0
                ? `+${formatCurrency(differencePaise)} (Surplus)`
                : `${formatCurrency(differencePaise)} (Shortage)`}
            </div>
          </div>

          <div className="pt-2 sm:pt-5 space-y-2">
            <button
              onClick={handleSaveCashCount}
              className="w-full py-2.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-colors"
            >
              Save Day's Cash Count
            </button>
            {savedToast && (
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 py-1 px-2 rounded-xl text-center">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Count saved successfully!</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Entries List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="font-bold text-base text-slate-900">
            Cash Transactions for {new Date(selectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ({dayEntries.length})
          </h2>
          <span className="text-xs text-slate-500">Auto-recorded from POS, Jama &amp; Expenses</span>
        </div>

        {dayEntries.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Banknote className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600">No cash transactions on this date</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Cash bills, customer cash collections, and shop cash expenses will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {dayEntries.map(entry => {
              const isIn = entry.type === 'CASH_IN';
              return (
                <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIn
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                        {entry.description}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <span className="font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 text-slate-700">
                          {getCategoryLabel(entry.category)}
                        </span>
                        <span>•</span>
                        <span>
                          {new Date(entry.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`font-black text-sm sm:text-base tabular-nums ${
                        isIn ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIn ? '+' : '-'}
                      {formatCurrency(entry.amountPaise)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ADD CASH ENTRY MODAL */}
      {isAddEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateEntry}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Cash Entry</h3>
              <button
                type="button"
                onClick={() => setIsAddEntryOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* In / Out Switch */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setEntryType('CASH_IN');
                  setEntryCategory('OTHER_IN');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  entryType === 'CASH_IN'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Cash In (+)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryType('CASH_OUT');
                  setEntryCategory('OTHER_OUT');
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  entryType === 'CASH_OUT'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Cash Out (-)
              </button>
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
                value={entryAmountRupees}
                onChange={e => setEntryAmountRupees(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={entryCategory}
                onChange={e => setEntryCategory(e.target.value as CashbookCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                {entryType === 'CASH_IN' ? (
                  <>
                    <option value="CASH_SALE">Cash Sale</option>
                    <option value="CUSTOMER_JAMA">Customer Jama</option>
                    <option value="OTHER_IN">Other Cash Received</option>
                  </>
                ) : (
                  <>
                    <option value="SUPPLIER_PAYMENT">Supplier Payment</option>
                    <option value="SHOP_EXPENSE">Shop Expense</option>
                    <option value="OTHER_OUT">Other Cash Paid Out / Owner Draw</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description / Reason
              </label>
              <input
                type="text"
                required
                value={entryDescription}
                onChange={e => setEntryDescription(e.target.value)}
                placeholder="e.g. Tea and snacks, Owner personal draw, Scrap sale"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsAddEntryOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700"
              >
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
