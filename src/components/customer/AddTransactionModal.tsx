/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, IndianRupee, Calendar, Tag, CheckCircle2 } from 'lucide-react';
import { Customer, LanguageCode, TransactionType } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { rupeesToPaise } from '../../utils/money';

interface AddTransactionModalProps {
  customer: Customer | null;
  type: TransactionType;
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSubmit: (
    customerId: string,
    type: TransactionType,
    amountPaise: number,
    date: string,
    description?: string,
    paymentMode?: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | 'OTHER'
  ) => void;
}

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  customer,
  type,
  isOpen,
  language,
  onClose,
  onSubmit,
}) => {
  if (!isOpen || !customer) return null;
  const t = getTranslation(language);

  const isUdhaar = type === 'UDHAAR';

  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('CASH');
  const [error, setError] = useState('');

  // Quick chips for Indian shop transactions (max 80 chars)
  const udhaarChips = [
    'Monthly Ration',
    'Rice bags & Flour',
    'Oil, Masala & Sugar',
    'Milk & Daily Bread',
    'Cold Drinks & Snacks',
    'Household supplies',
  ];

  const jamaChips = [
    'Cash on Counter',
    'Google Pay / UPI',
    'PhonePe payment',
    'Bank Transfer (NEFT)',
    'Part payment received',
    'Full settlement',
  ];

  const chips = isUdhaar ? udhaarChips : jamaChips;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) {
      setError('Please enter a valid amount greater than ₹0');
      return;
    }
    if (description.length > 80) {
      setError('Description must be 80 characters or fewer');
      return;
    }

    onSubmit(
      customer.id,
      type,
      paise,
      date,
      description.trim() ? description.trim().slice(0, 80) : undefined,
      !isUdhaar ? paymentMode : undefined
    );

    // Reset
    setAmountStr('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                isUdhaar ? 'bg-rose-600' : 'bg-emerald-600'
              }`}
            >
              {isUdhaar ? (
                <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isUdhaar ? t.addUdhaar : t.addJama}
              </h2>
              <p className="text-xs text-slate-500">
                Customer: <span className="font-semibold text-slate-700">{customer.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="my-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 my-4 overflow-y-auto pr-1">
          {/* Large Amount Field */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t.amount} *
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-slate-400">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                autoFocus
                required
                value={amountStr}
                onChange={e => {
                  setAmountStr(e.target.value);
                  setError('');
                }}
                placeholder="0.00"
                className={`w-full pl-10 pr-4 py-3 rounded-2xl border text-2xl font-black tracking-tight focus:outline-none transition-all tabular-nums ${
                  isUdhaar
                    ? 'border-rose-200 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 text-rose-700'
                    : 'border-emerald-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-emerald-700'
                }`}
              />
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t.date}
            </label>
            <div className="relative">
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
              />
            </div>
          </div>

          {/* Payment Mode for JAMA */}
          {!isUdhaar && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t.paymentMode}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['CASH', 'UPI', 'BANK', 'CHEQUE'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                      paymentMode === mode
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Description Field (Strict Max 80 chars) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                {t.optionalDescription}
              </label>
              <span className={`text-[11px] font-semibold ${description.length > 70 ? 'text-amber-600' : 'text-slate-400'}`}>
                {description.length}/80
              </span>
            </div>
            <input
              type="text"
              maxLength={80}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={t.descriptionPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600"
            />

            {/* Quick Chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {chips.map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDescription(chip)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium transition-colors"
                >
                  + {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Submit buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs transition-colors min-h-[42px] ${
                isUdhaar
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              Save {isUdhaar ? 'Udhaar' : 'Jama'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
