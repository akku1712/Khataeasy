/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X, Printer, Download } from 'lucide-react';
import { Customer, CustomerTransaction, Shop } from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';

interface PassbookPrintModalProps {
  customer: Customer | null;
  shop: Shop;
  transactions: CustomerTransaction[];
  isOpen: boolean;
  onClose: () => void;
}

export const PassbookPrintModal: React.FC<PassbookPrintModalProps> = ({
  customer,
  shop,
  transactions,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !customer) return null;

  const customerTxs = transactions.filter(t => t.customerId === customer.id);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top toolbar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:hidden">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Official Customer Passbook</h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
              Print Ready
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Passbook Body */}
        <div className="overflow-y-auto flex-1 my-3 p-4 sm:p-6 bg-slate-50 border border-slate-200 rounded-2xl print:border-none print:bg-white print:p-0">
          {/* Shop Header */}
          <div className="border-b-2 border-slate-800 pb-4 text-center">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {shop.name}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              {shop.category} · Phone: {shop.phoneNumber}
            </p>
            {shop.address && <p className="text-xs text-slate-500">{shop.address}</p>}
            <div className="mt-2 text-xs font-bold text-purple-900 uppercase tracking-wider">
              CUSTOMER KHATA PASSBOOK STATEMENT
            </div>
          </div>

          {/* Customer & Balance Meta */}
          <div className="py-4 grid grid-cols-2 gap-4 text-xs border-b border-slate-200">
            <div>
              <div className="font-bold text-slate-900 text-sm">{customer.name}</div>
              <div className="text-slate-600">Mobile: +91 {customer.phoneNumber}</div>
              {customer.address && <div className="text-slate-500">{customer.address}</div>}
            </div>

            <div className="text-right">
              <div className="text-slate-500">Statement Date: {new Date().toLocaleDateString('en-IN')}</div>
              <div className="mt-1 font-bold text-xs text-slate-700">Current Outstanding Balance:</div>
              <div className="text-lg font-black text-slate-900 tabular-nums">
                {formatCurrency(customer.currentBalancePaise)}
              </div>
              <div className="text-[10px] text-slate-500 uppercase font-semibold">
                {customer.currentBalancePaise > 0
                  ? "Customer's Net Due (Udhaar)"
                  : customer.currentBalancePaise < 0
                  ? 'Customer Advance'
                  : 'Fully Settled'}
              </div>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b-2 border-slate-300 text-slate-600 font-bold uppercase text-[10px]">
                  <th className="py-2">Date</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Particulars / Note</th>
                  <th className="py-2 text-right">Debit (Udhaar ₹)</th>
                  <th className="py-2 text-right">Credit (Jama ₹)</th>
                  <th className="py-2 text-right">Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {customerTxs.map(t => {
                  const isUdhaar = t.type === 'UDHAAR';
                  return (
                    <tr key={t.id} className="hover:bg-white/50">
                      <td className="py-2 font-medium">{t.date}</td>
                      <td className="py-2 font-bold">{t.type}</td>
                      <td className="py-2 max-w-[200px] truncate text-slate-700">
                        {t.description || '-'}
                      </td>
                      <td className="py-2 text-right font-semibold text-rose-700">
                        {isUdhaar ? paiseToRupees(t.amountPaise).toFixed(2) : '-'}
                      </td>
                      <td className="py-2 text-right font-semibold text-emerald-700">
                        {!isUdhaar ? paiseToRupees(t.amountPaise).toFixed(2) : '-'}
                      </td>
                      <td className="py-2 text-right font-bold text-slate-900">
                        {paiseToRupees(t.balanceAfterPaise).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer certification */}
          <div className="mt-8 pt-4 border-t border-slate-300 flex justify-between items-end text-[11px] text-slate-500">
            <div>
              Generated via KhataEasy Digital Business Platform
              <br />
              All records secured and verified by {shop.name}.
            </div>
            <div className="text-right">
              <div className="h-10 border-b border-slate-400 w-36 mb-1" />
              <span>Authorized Signature / Stamp</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
