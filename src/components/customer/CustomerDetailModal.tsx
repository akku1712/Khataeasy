/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  X,
  Phone,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Calendar,
  AlertTriangle,
  MapPin,
  Clock,
  Printer,
  FileText
} from 'lucide-react';
import { Customer, CustomerTransaction, Shop, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface CustomerDetailModalProps {
  customer: Customer | null;
  shop: Shop;
  user: UserProfile;
  transactions: CustomerTransaction[];
  isOpen: boolean;
  onClose: () => void;
  onAddUdhaar: (customer: Customer) => void;
  onAddJama: (customer: Customer) => void;
  onSendReminder: (customer: Customer) => void;
  onPrintPassbook: (customer: Customer) => void;
}

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  customer,
  shop,
  user,
  transactions,
  isOpen,
  onClose,
  onAddUdhaar,
  onAddJama,
  onSendReminder,
  onPrintPassbook,
}) => {
  if (!isOpen || !customer) return null;
  const t = getTranslation(user.language);

  const customerTxs = transactions.filter(t => t.customerId === customer.id);

  const totalUdhaarPaise = customerTxs
    .filter(t => t.type === 'UDHAAR')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  const totalJamaPaise = customerTxs
    .filter(t => t.type === 'JAMA')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  const isOwed = customer.currentBalancePaise > 0;
  const isAdvance = customer.currentBalancePaise < 0;

  // Overdue calculation
  const today = new Date();
  let overdueDays = 0;
  if (customer.dueDate && isOwed) {
    const due = new Date(customer.dueDate);
    if (due < today) {
      const diffTime = Math.abs(today.getTime() - due.getTime());
      overdueDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }
  }


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50 to-purple-50/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
              {customer.name.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {customer.name}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{customer.phoneNumber}</span>
                {customer.address && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 truncate max-w-[150px]">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      {customer.address}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={`tel:${customer.phoneNumber}`}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="Call"
            >
              <Phone className="w-4 h-4" />
            </a>
            {isOwed && (
              <button
                onClick={() => onSendReminder(customer)}
                className="p-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 transition-colors"
                title="Send WhatsApp / SMS Reminder"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Balance & Overdue Bar */}
        <div className="p-4 sm:p-5 bg-white border-b border-slate-100">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-rose-50/80 border border-rose-100">
              <span className="text-[10px] font-bold text-rose-800 uppercase tracking-wider block">
                Total Udhaar
              </span>
              <span className="text-sm sm:text-base font-extrabold text-rose-700 tabular-nums">
                {formatCurrency(totalUdhaarPaise)}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/80 border border-emerald-100">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                Total Jama
              </span>
              <span className="text-sm sm:text-base font-extrabold text-emerald-700 tabular-nums">
                {formatCurrency(totalJamaPaise)}
              </span>
            </div>

            <div
              className={`p-3 rounded-2xl border ${
                isOwed
                  ? 'bg-purple-50/90 border-purple-200 text-purple-900'
                  : isAdvance
                  ? 'bg-teal-50/90 border-teal-200 text-teal-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider block">
                {isOwed ? t.youWillGet : isAdvance ? t.youWillGive : 'Net Balance'}
              </span>
              <span className="text-sm sm:text-base font-extrabold tabular-nums">
                {formatCurrency(customer.currentBalancePaise)}
              </span>
            </div>
          </div>

          {/* Overdue alert if applicable */}
          {overdueDays > 0 && (
            <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Overdue by {overdueDays} days (Due date: {customer.dueDate})</span>
              </div>
              <button
                onClick={() => onSendReminder(customer)}
                className="font-bold underline text-amber-800 hover:text-amber-950"
              >
                Send Reminder &rarr;
              </button>
            </div>
          )}
        </div>

        {/* Ledger Toolbar */}
        <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Complete Ledger History ({customerTxs.length})</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onPrintPassbook(customer)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 transition-colors font-bold text-xs"
              title="Print Customer PDF Statement / Passbook"
            >
              <FileText className="w-3.5 h-3.5 text-purple-600" />
              <span>PDF Statement</span>
            </button>
          </div>
        </div>

        {/* Transaction History List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5 divide-y divide-slate-100">
          {customerTxs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No transactions recorded for this customer yet.
            </div>
          ) : (
            customerTxs.map(tx => {
              const isUdhaar = tx.type === 'UDHAAR';
              return (
                <div key={tx.id} className="pt-2.5 first:pt-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isUdhaar ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isUdhaar ? (
                        <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-slate-800 truncate">
                        {tx.description || (isUdhaar ? 'Udhaar (Credit Given)' : 'Jama (Payment Received)')}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {tx.date} · {tx.paymentMode || 'CASH'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        isUdhaar ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {isUdhaar ? '-' : '+'} {formatCurrency(tx.amountPaise)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">
                      Bal: {formatCurrency(tx.balanceAfterPaise)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Fixed Bottom Action Buttons: Give Udhaar & Accept Jama */}
        <div className="p-4 bg-white border-t border-slate-100 grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              onClose();
              onAddUdhaar(customer);
            }}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-bold text-sm shadow-xs transition-all min-h-[48px]"
          >
            <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />
            <span>{t.addUdhaar}</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onAddJama(customer);
            }}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-sm shadow-xs transition-all min-h-[48px]"
          >
            <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
            <span>{t.addJama}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
