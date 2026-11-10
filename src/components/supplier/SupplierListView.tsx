/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Search,
  Truck,
  Plus,
  Phone,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownLeft,
  MapPin,
  Clock,
  Printer,
  FileText
} from 'lucide-react';
import { Supplier, UserProfile, Shop } from '../../types';
import { formatCurrency } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface SupplierListViewProps {
  user: UserProfile;
  shop: Shop;
  suppliers: Supplier[];
  onSelectSupplier: (supplier: Supplier) => void;
  onAddSupplier: () => void;
}

export const SupplierListView: React.FC<SupplierListViewProps> = ({
  user,
  shop,
  suppliers,
  onSelectSupplier,
  onAddSupplier,
}) => {
  const t = getTranslation(user.language);
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.phoneNumber.includes(searchTerm) ||
    (s.category && s.category.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const totalPayablePaise = suppliers.reduce((sum, s) => sum + Math.max(0, s.currentBalancePaise), 0);

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      {/* Top Header Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{t.supplierTitle}</h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
              {suppliers.length} suppliers
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Total Payable to Suppliers:{' '}
            <span className="font-extrabold text-teal-700 tabular-nums">
              {formatCurrency(totalPayablePaise)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrintPdf}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            title="Print Supplier Summary PDF"
          >
            <Printer className="w-4 h-4 text-teal-600" />
            <span className="hidden sm:inline">PDF Statement</span>
          </button>

          <button
            onClick={onAddSupplier}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold text-xs shadow-xs transition-all shrink-0 min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addSupplier}</span>
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          placeholder="Search suppliers by name, phone or category..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 shadow-2xs"
        />
      </div>

      {/* Supplier Cards List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200/80 text-center">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-3">
              <Truck className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No suppliers found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Add your distributors, wholesalers and manufacturers to track purchase bills and payments.
            </p>
            <button
              onClick={onAddSupplier}
              className="mt-4 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold shadow-xs hover:bg-teal-700 transition-colors"
            >
              {t.addSupplier}
            </button>
          </div>
        ) : (
          filtered.map(sup => (
            <div
              key={sup.id}
              onClick={() => onSelectSupplier(sup)}
              className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-teal-300 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-teal-100 to-emerald-100 text-teal-700 flex items-center justify-center font-bold text-base shrink-0 border border-teal-200/60">
                  <Truck className="w-5 h-5 stroke-[2.2]" />
                </div>

                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 group-hover:text-teal-700 transition-colors truncate">
                    {sup.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span>{sup.phoneNumber}</span>
                    {sup.category && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[11px] font-semibold text-slate-600 px-1.5 py-0.2 rounded-sm bg-slate-100">
                          {sup.category}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-base font-extrabold text-teal-700 tabular-nums">
                    {formatCurrency(sup.currentBalancePaise)}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.supplierBalance}
                  </div>
                </div>

                <a
                  href={`tel:${sup.phoneNumber}`}
                  onClick={e => e.stopPropagation()}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors"
                  title="Call Supplier"
                >
                  <Phone className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
