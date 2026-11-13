/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Equal, Boxes } from 'lucide-react';
import { Product, LanguageCode } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface ManualStockModalProps {
  product: Product | null;
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSubmit: (
    productId: string,
    action: 'ADD' | 'REDUCE' | 'SET',
    quantity: number,
    reason?: string
  ) => void;
}

export const ManualStockModal: React.FC<ManualStockModalProps> = ({
  product,
  isOpen,
  language,
  onClose,
  onSubmit,
}) => {
  const t = getTranslation(language);

  const [action, setAction] = useState<'ADD' | 'REDUCE' | 'SET'>('ADD');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && product) {
      setAction('ADD');
      setQty('');
      setReason('New Stock Received');
      setError('');
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const reasonChips: Record<'ADD' | 'REDUCE' | 'SET', string[]> = {
    ADD: ['New Stock Received', 'Supplier Delivery', 'Customer Return'],
    REDUCE: ['Counter Sale', 'Damaged / Expired', 'Self Use'],
    SET: ['Physical Stock Verification', 'Opening Balance Correction'],
  };

  const handleActionChange = (newAct: 'ADD' | 'REDUCE' | 'SET') => {
    setAction(newAct);
    setError('');
    setReason(reasonChips[newAct][0]);
    if (newAct === 'SET') {
      setQty(String(product.availableQuantity));
    } else {
      setQty('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(qty);
    if (isNaN(num) || (action !== 'SET' && num <= 0) || (action === 'SET' && num < 0)) {
      setError('Please enter a valid quantity');
      return;
    }

    if (action === 'REDUCE' && num > product.availableQuantity) {
      setError(
        `Cannot reduce ${num} ${product.unit}. Current reference stock is ${product.availableQuantity} ${product.unit}.`
      );
      return;
    }

    onSubmit(product.id, action, num, reason.trim() || undefined);
    onClose();
  };

  const previewNewQty = () => {
    const num = parseFloat(qty);
    if (isNaN(num)) return product.availableQuantity;
    if (action === 'ADD') return product.availableQuantity + Math.abs(num);
    if (action === 'REDUCE') return Math.max(0, product.availableQuantity - Math.abs(num));
    return Math.max(0, num);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{t.adjustStock || 'Adjust Reference Stock'}</h2>
              <p className="text-xs text-slate-500 truncate max-w-[230px]">
                {product.name} ({product.availableQuantity} {product.unit})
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
          {/* Action Toggle: Add / Reduce / Set */}
          <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => handleActionChange('ADD')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                action === 'ADD'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Add (+)</span>
            </button>
            <button
              type="button"
              onClick={() => handleActionChange('REDUCE')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                action === 'REDUCE'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Reduce (-)</span>
            </button>
            <button
              type="button"
              onClick={() => handleActionChange('SET')}
              className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                action === 'SET'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Equal className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Set (=)</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                {action === 'SET' ? 'Actual Count on Shelf' : 'Quantity'} ({product.unit}) *
              </label>
              <span className="text-[11px] font-bold text-purple-700">
                New Stock: {previewNewQty()} {product.unit}
              </span>
            </div>
            <input
              type="number"
              step="any"
              min={action === 'SET' ? '0' : '0.01'}
              autoFocus
              required
              value={qty}
              onChange={e => {
                setQty(e.target.value);
                setError('');
              }}
              placeholder={action === 'SET' ? String(product.availableQuantity) : `e.g. 10 ${product.unit}`}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-2xl font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Reason / Note</label>
            <input
              type="text"
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Optional note"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {reasonChips[action].map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setReason(chip)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium transition-colors"
                >
                  {chip}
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
                action === 'ADD'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : action === 'REDUCE'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
