/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  FileBarChart2,
  Calendar,
  Download,
  Printer,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  Filter
} from 'lucide-react';
import {
  Customer,
  CustomerTransaction,
  Supplier,
  SupplierTransaction,
  UserProfile,
  Shop
} from '../../types';
import { formatCurrency, paiseToRupees } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface ReportsViewProps {
  user: UserProfile;
  shop: Shop;
  customers: Customer[];
  customerTransactions: CustomerTransaction[];
  suppliers: Supplier[];
  supplierTransactions: SupplierTransaction[];
  onOpenPlans: () => void;
  onPrintReport: (type: string) => void;
}

type ReportTab = 'daily' | 'monthly' | 'customers' | 'suppliers' | 'trends';

export const ReportsView: React.FC<ReportsViewProps> = ({
  user,
  shop,
  customers,
  customerTransactions,
  suppliers,
  supplierTransactions,
  onOpenPlans,
  onPrintReport,
}) => {
  const t = getTranslation(user.language);
  const isPremium = user.plan !== 'free';

  const [activeTab, setActiveTab] = useState<ReportTab>('daily');

  const todayStr = new Date().toISOString().slice(0, 10);

  // Daily Stats
  const todayCustTxs = customerTransactions.filter(t => t.date.startsWith(todayStr));
  const todayReceived = todayCustTxs
    .filter(t => t.type === 'JAMA')
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const todayGiven = todayCustTxs
    .filter(t => t.type === 'UDHAAR')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  // Monthly Stats (last 30 days)
  const monthReceived = customerTransactions
    .filter(t => t.type === 'JAMA')
    .reduce((sum, t) => sum + t.amountPaise, 0);
  const monthGiven = customerTransactions
    .filter(t => t.type === 'UDHAAR')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  // Customer outstanding totals
  const totalCustomerOwed = customers.reduce(
    (sum, c) => (c.currentBalancePaise > 0 ? sum + c.currentBalancePaise : sum),
    0
  );
  const totalSupplierPayable = suppliers.reduce(
    (sum, s) => (s.currentBalancePaise > 0 ? sum + s.currentBalancePaise : sum),
    0
  );

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{t.reportsTitle}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Clear financial statements, cashbook summaries, and printable PDF reports
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onPrintReport(activeTab)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Generate &amp; Print PDF Report</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {[
          { id: 'daily' as ReportTab, label: t.dailySummaryReport },
          { id: 'monthly' as ReportTab, label: t.monthlySummaryReport },
          { id: 'customers' as ReportTab, label: t.customerOutstandingReport },
          { id: 'suppliers' as ReportTab, label: t.supplierPayableReport },
          { id: 'trends' as ReportTab, label: 'Trends & Analytics', isPro: true },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              if (tab.isPro && !isPremium) {
                onOpenPlans();
              } else {
                setActiveTab(tab.id);
              }
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all relative ${
              activeTab === tab.id
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
            {tab.isPro && !isPremium && (
              <span className="ml-1 text-[9px] font-black px-1 rounded-sm bg-purple-700 text-white">
                PRO
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Daily Cashbook Report */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-500 block">Today's Cash In (Jama)</span>
                <span className="text-2xl font-extrabold text-emerald-600 tabular-nums">
                  {formatCurrency(todayReceived)}
                </span>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Money collected from customers today
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ArrowUpRight className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-500 block">Today's Credit Out (Udhaar)</span>
                <span className="text-2xl font-extrabold text-rose-600 tabular-nums">
                  {formatCurrency(todayGiven)}
                </span>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Goods given on credit today
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <ArrowDownLeft className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>
          </div>

          {/* Today's Transactions Table */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Today's Entries ({todayCustTxs.length})
            </h3>
            {todayCustTxs.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No transactions recorded for today ({todayStr}) yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {todayCustTxs.map(tx => {
                  const cust = customers.find(c => c.id === tx.customerId);
                  const isUdhaar = tx.type === 'UDHAAR';
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold text-slate-800">{cust?.name}</div>
                        <div className="text-[11px] text-slate-500">{tx.description || tx.type}</div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-black tabular-nums ${
                            isUdhaar ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                        >
                          {isUdhaar ? '-' : '+'} {formatCurrency(tx.amountPaise)}
                        </span>
                        <div className="text-[10px] text-slate-400">{tx.paymentMode || 'CASH'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Monthly Business Summary */}
      {activeTab === 'monthly' && (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-900 to-indigo-900 text-white shadow-md">
            <h3 className="text-xs font-bold text-purple-200 uppercase tracking-wider">
              Monthly Credit Turnover
            </h3>
            <div className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <span className="text-xs text-purple-300">Total Money Collected:</span>
                <div className="text-2xl font-black text-emerald-400 tabular-nums">
                  {formatCurrency(monthReceived)}
                </div>
              </div>
              <div>
                <span className="text-xs text-purple-300">Total Credit Extended:</span>
                <div className="text-2xl font-black text-rose-300 tabular-nums">
                  {formatCurrency(monthGiven)}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-2">Net Position</h3>
            <p className="text-xs text-slate-500 mb-4">
              Your overall market credit health and working capital ratio.
            </p>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100">
                <span className="text-xs font-bold text-purple-900 block">Total You'll Get</span>
                <span className="text-xl font-black text-purple-800 tabular-nums">
                  {formatCurrency(totalCustomerOwed)}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-100">
                <span className="text-xs font-bold text-teal-900 block">Total You'll Give</span>
                <span className="text-xl font-black text-teal-800 tabular-nums">
                  {formatCurrency(totalSupplierPayable)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Customer Outstanding List */}
      {activeTab === 'customers' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Customer Balances ({customers.length})
            </h3>
            <button
              onClick={() => onPrintReport('customers')}
              className="text-xs font-bold text-purple-700 hover:text-purple-900"
            >
              Print PDF Statement &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {customers.map(c => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-800">{c.name}</div>
                  <div className="text-[11px] text-slate-400">{c.phoneNumber}</div>
                </div>
                <div className="text-right">
                  <div
                    className={`font-black tabular-nums ${
                      c.currentBalancePaise > 0
                        ? 'text-rose-600'
                        : c.currentBalancePaise < 0
                        ? 'text-emerald-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {formatCurrency(c.currentBalancePaise)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {c.currentBalancePaise > 0 ? "You'll Get" : c.currentBalancePaise < 0 ? "You'll Give" : 'Settled'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Supplier Payables List */}
      {activeTab === 'suppliers' && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Supplier Payables ({suppliers.length})
            </h3>
            <button
              onClick={() => onPrintReport('suppliers')}
              className="text-xs font-bold text-teal-700 hover:text-teal-900"
            >
              Print PDF Statement &rarr;
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {suppliers.map(s => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-800">{s.name}</div>
                  <div className="text-[11px] text-slate-400">{s.category || 'Supplier'}</div>
                </div>
                <div className="text-right">
                  <div className="font-black text-teal-700 tabular-nums">
                    {formatCurrency(s.currentBalancePaise)}
                  </div>
                  <div className="text-[10px] text-slate-400">Payable</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Trends & Analytics (Premium) */}
      {activeTab === 'trends' && (() => {
        const overdueCount = customers.filter(c => c.isOverdue && c.currentBalancePaise > 0).length;
        const overduePct = customers.length > 0 ? ((overdueCount / customers.length) * 100).toFixed(1) : '0.0';
        const customersWithTx = new Set(customerTransactions.map(tx => tx.customerId)).size;
        const activeRatio = customers.length > 0 ? Math.round((customersWithTx / customers.length) * 100) : 0;
        return (
          <div className="p-8 rounded-3xl bg-white border border-slate-200/80 text-center">
            <div className="w-12 h-12 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Business Credit Analytics</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Live metrics computed directly from your local ledger entries and customer accounts.
            </p>
            <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 max-w-sm mx-auto text-left space-y-1.5">
              <div>Total Customers Tracked: <span className="font-bold">{customers.length}</span></div>
              <div>Overdue Customers: <span className="font-bold text-amber-600">{overduePct}% ({overdueCount})</span></div>
              <div>Active Ledger Participation: <span className="font-bold text-emerald-600">{activeRatio}%</span></div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
