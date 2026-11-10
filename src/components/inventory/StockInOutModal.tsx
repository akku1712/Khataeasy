/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, Boxes } from 'lucide-react';
import { Product, LanguageCode, StockMovementType } from '../../types';
import { getTranslation } from '../../i18n/translations';

interface StockInOutModalProps {
  product: Product | null;
  type: 'IN' | 'OUT';
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
  onSubmit: (productId: string, quantityChange: number, type: StockMovementType, reason?: string) => void;
}

export const StockInOutModal: React.FC<StockInOutModalProps> = ({
  product,
  type,
  isOpen,
  language,
  onClose,
  onSubmit,
}) => {
  if (!isOpen || !product) return null;
  const t = getTranslation(language);

  const isIn = type === 'IN';
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState(isIn ? 'New Stock Restock' : 'Counter Sale');
  const [error, setError] = useState('');

  const inChips = ['Wholesale Restock', 'Supplier Delivery', 'Return Received', 'Inventory Count Adjustment'];
  const outChips = ['Counter Sale', 'Customer Delivery', 'Damaged / Expired Goods', 'Stock Correction'];

  const chips = isIn ? inChips : outChips;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const count = parseInt(qty, 10);
    if (isNaN(count) || count <= 0) {
      setError('Please enter a valid quantity greater than 0');
      return;
    }

    if (!isIn && count > product.availableQuantity) {
      setError(`Cannot remove ${count} ${product.unit}. Current stock is only ${product.availableQuantity} ${product.unit}.`);
      return;
    }

    const movementType: StockMovementType = isIn ? 'IN' : reason.includes('Damage') ? 'DAMAGE' : 'OUT';
    onSubmit(product.id, count, movementType, reason);

    setQty('');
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
                isIn ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {isIn ? (
                <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <ArrowUpRight className="w-5 h-5 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isIn ? 'Stock In (+)' : 'Stock Out (-)'}
              </h2>
              <p className="text-xs text-slate-500">
                {product.name} (Current: {product.availableQuantity} {product.unit})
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
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Quantity ({product.unit}) *
            </label>
            <input
              type="number"
              min="1"
              autoFocus
              required
              value={qty}
              onChange={e => {
                setQty(e.target.value);
                setError('');
              }}
              placeholder={`e.g. 5 ${product.unit}`}
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-2xl font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500/20 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Reason / Stock Note
            </label>
            <input
              type="text"
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />

            <div className="flex flex-wrap gap-1.5 mt-2">
              {chips.map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setReason(chip)}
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
                isIn ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              Confirm {isIn ? 'Stock In' : 'Stock Out'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
