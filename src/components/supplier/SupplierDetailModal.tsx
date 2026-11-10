/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  X,
  Phone,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  MapPin,
  Clock,
  Truck,
  FileText,
  Printer
} from 'lucide-react';
import { Supplier, SupplierTransaction, Shop, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface SupplierDetailModalProps {
  supplier: Supplier | null;
  shop: Shop;
  user: UserProfile;
  transactions: SupplierTransaction[];
  isOpen: boolean;
  onClose: () => void;
  onAddPurchase: (supplier: Supplier) => void;
  onAddPayment: (supplier: Supplier) => void;
}

export const SupplierDetailModal: React.FC<SupplierDetailModalProps> = ({
  supplier,
  shop,
  user,
  transactions,
  isOpen,
  onClose,
  onAddPurchase,
  onAddPayment,
}) => {
  if (!isOpen || !supplier) return null;
  const t = getTranslation(user.language);

  const supplierTxs = transactions.filter(t => t.supplierId === supplier.id);

  const totalPurchasePaise = supplierTxs
    .filter(t => t.type === 'PURCHASE')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  const totalPaymentPaise = supplierTxs
    .filter(t => t.type === 'PAYMENT')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  const handlePrintPdfStatement = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-teal-50/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {supplier.name}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{supplier.phoneNumber}</span>
                {supplier.category && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-teal-800">{supplier.category}</span>
                  </>
                )}
                {supplier.address && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[140px]">{supplier.address}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={`tel:${supplier.phoneNumber}`}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="Call Supplier"
            >
              <Phone className="w-4 h-4" />
            </a>
            <button
              onClick={onClose}
              className="p-2.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Balance Stats */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-100">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Total Purchases
              </span>
              <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                {formatCurrency(totalPurchasePaise)}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-100">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                Total Paid
              </span>
              <span className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums">
                {formatCurrency(totalPaymentPaise)}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-teal-50/90 border border-teal-200">
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
                {t.supplierBalance}
              </span>
              <span className="text-sm sm:text-base font-extrabold text-teal-700 tabular-nums">
                {formatCurrency(supplier.currentBalancePaise)}
              </span>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Supplier Ledger ({supplierTxs.length})</span>
          </div>

          <button
            onClick={handlePrintPdfStatement}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 transition-colors font-bold text-xs"
            title="Print Supplier PDF Statement"
          >
            <Printer className="w-3.5 h-3.5 text-teal-700" />
            <span>PDF Statement</span>
          </button>
        </div>

        {/* Ledger List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 divide-y divide-slate-100">
          {supplierTxs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No transactions recorded for this supplier yet.
            </div>
          ) : (
            supplierTxs.map(tx => {
              const isPurchase = tx.type === 'PURCHASE';
              return (
                <div key={tx.id} className="pt-2.5 first:pt-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isPurchase ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isPurchase ? (
                        <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-slate-800 truncate">
                        {tx.description || (isPurchase ? 'Purchase Bill' : 'Payment Made')}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {tx.date} {tx.billNumber ? `· Bill: ${tx.billNumber}` : ''} · {tx.paymentMode || 'CASH'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        isPurchase ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {isPurchase ? '+' : '-'} {formatCurrency(tx.amountPaise)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">
                      Payable: {formatCurrency(tx.balanceAfterPaise)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-white border-t border-slate-100 grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              onClose();
              onAddPurchase(supplier);
            }}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white font-bold text-sm shadow-xs transition-all min-h-[48px]"
          >
            <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
            <span>{t.addPurchase}</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onAddPayment(supplier);
            }}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white font-bold text-sm shadow-xs transition-all min-h-[48px]"
          >
            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
            <span>{t.addSupplierPayment}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
