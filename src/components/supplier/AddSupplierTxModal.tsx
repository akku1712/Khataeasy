/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Supplier, LanguageCode, SupplierTxType } from '../../types';
import { getTranslation } from '../../i18n/translations';
import { rupeesToPaise } from '../../utils/money';

interface AddSupplierTxModalProps {
  supplier: Supplier | null;
  type: SupplierTxType; // PURCHASE = Goods In (+ owed); PAYMENT = Paid (- owed)
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSubmit: (
    supplierId: string,
    type: SupplierTxType,
    amountPaise: number,
    date: string,
    description?: string,
    billNumber?: string,
    paymentMode?: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE'
  ) => void;
}

export const AddSupplierTxModal: React.FC<AddSupplierTxModalProps> = ({
  supplier,
  type,
  isOpen,
  language,
  onClose,
  onSubmit,
}) => {
  if (!isOpen || !supplier) return null;
  const t = getTranslation(language);

  const isPurchase = type === 'PURCHASE';

  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [billNumber, setBillNumber] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CHEQUE'>('UPI');
  const [error, setError] = useState('');

  const chips = isPurchase
    ? ['Bulk Rice Stock', 'Refined Cooking Oil', 'Wheat Flour bags', 'Spices & Condiments', 'FMCG Packets']
    : ['UPI via PhonePe', 'Counter Cash Paid', 'Bank NEFT Transfer', 'Cheque Cleared', 'Part Payment'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const paise = rupeesToPaise(amountStr);
    if (paise <= 0) {
      setError('Please enter a valid amount greater than ₹0');
      return;
    }

    onSubmit(
      supplier.id,
      type,
      paise,
      date,
      description.trim() ? description.trim().slice(0, 80) : undefined,
      billNumber.trim() ? billNumber.trim() : undefined,
      !isPurchase ? paymentMode : undefined
    );

    setAmountStr('');
    setBillNumber('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white shadow-xs ${
                isPurchase ? 'bg-amber-600' : 'bg-teal-600'
              }`}
            >
              {isPurchase ? (
                <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isPurchase ? t.addPurchase : t.addSupplierPayment}
              </h2>
              <p className="text-xs text-slate-500">
                Supplier: <span className="font-semibold text-slate-700">{supplier.name}</span>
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
          {/* Amount */}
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
                  isPurchase
                    ? 'border-amber-200 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 text-amber-700'
                    : 'border-teal-200 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 text-teal-700'
                }`}
              />
            </div>
          </div>

          {/* Date & Bill Number */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t.date}</label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isPurchase ? 'Bill / Invoice No.' : 'Tx / Ref No.'}
              </label>
              <input
                type="text"
                value={billNumber}
                onChange={e => setBillNumber(e.target.value)}
                placeholder="e.g. INV-8921"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          {/* Payment Mode for payments */}
          {!isPurchase && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t.paymentMode}</label>
              <div className="grid grid-cols-4 gap-2">
                {(['UPI', 'CASH', 'BANK', 'CHEQUE'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                      paymentMode === mode
                        ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">{t.optionalDescription}</label>
              <span className="text-[11px] text-slate-400">{description.length}/80</span>
            </div>
            <input
              type="text"
              maxLength={80}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. 10 bags Basmati rice, 5 drums oil (max 80 chars)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />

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
                isPurchase ? 'bg-amber-600 hover:bg-amber-700' : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              Save {isPurchase ? 'Purchase' : 'Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
