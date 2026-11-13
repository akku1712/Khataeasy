/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Printer,
  Calendar,
  CheckCircle2,
  Trash2,
  X,
  Phone,
  Clock,
  Sparkles
} from 'lucide-react';
import { BorrowedLentRecord, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface BorrowedLentViewProps {
  user: UserProfile;
  records: BorrowedLentRecord[];
  onAddRecord: (record: Omit<BorrowedLentRecord, 'id' | 'createdAt'>) => void;
  onRecordRepayment: (id: string, repaymentPaise: number) => void;
  onDeleteRecord: (id: string) => void;
}

export const BorrowedLentView: React.FC<BorrowedLentViewProps> = ({
  user,
  records,
  onAddRecord,
  onRecordRepayment,
  onDeleteRecord,
}) => {
  const t = getTranslation(user.language);

  const [activeTab, setActiveTab] = useState<'LENT' | 'BORROWED'>('LENT');

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [personName, setPersonName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState<string>('');
  const [notes, setNotes] = useState('');

  // Repayment Modal
  const [repaymentRecord, setRepaymentRecord] = useState<BorrowedLentRecord | null>(null);
  const [repayRupees, setRepayRupees] = useState('');

  // Statement PDF preview modal
  const [statementRecord, setStatementRecord] = useState<BorrowedLentRecord | null>(null);

  const filteredRecords = records.filter(r => r.type === activeTab);

  const totalLentPendingPaise = records
    .filter(r => r.type === 'LENT' && !r.isSettled)
    .reduce((sum, r) => sum + (r.amountPaise - (r.repaidPaise || 0)), 0);

  const totalBorrowedPendingPaise = records
    .filter(r => r.type === 'BORROWED' && !r.isSettled)
    .reduce((sum, r) => sum + (r.amountPaise - (r.repaidPaise || 0)), 0);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName.trim() || !amountRupees) return;

    onAddRecord({
      userId: user.id,
      type: activeTab,
      personName: personName.trim(),
      phoneNumber: phoneNumber.trim() || undefined,
      amountPaise: rupeesToPaise(Number(amountRupees)),
      date,
      dueDate: dueDate || undefined,
      description: notes.trim() || undefined,
      notes: notes.trim() || undefined,
      isSettled: false,
      repaidPaise: 0,
    });

    setPersonName('');
    setPhoneNumber('');
    setAmountRupees('');
    setDueDate('');
    setNotes('');
    setIsAddOpen(false);
  };

  const handleRepaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repaymentRecord || !repayRupees) return;
    const paise = rupeesToPaise(Number(repayRupees));
    onRecordRepayment(repaymentRecord.id, paise);
    setRepaymentRecord(null);
    setRepayRupees('');
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" />
            {t.borrowedLentTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {t.borrowedLentSub}
          </p>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="py-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-indigo-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          {activeTab === 'LENT' ? t.addLentEntry : t.addBorrowedEntry}
        </button>
      </div>

      {/* Top 2 Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div
          onClick={() => setActiveTab('LENT')}
          className={`p-5 rounded-3xl border cursor-pointer transition-all ${
            activeTab === 'LENT'
              ? 'bg-gradient-to-br from-indigo-600 to-purple-700 text-white shadow-md shadow-indigo-500/15 border-transparent'
              : 'bg-white border-slate-200/80 text-slate-800 hover:border-indigo-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase">
            <span>{t.moneyLent}</span>
            <ArrowDownLeft className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums mt-1">
            {formatCurrency(totalLentPendingPaise)}
          </div>
          <span
            className={`text-[11px] block mt-0.5 ${
              activeTab === 'LENT' ? 'text-indigo-100' : 'text-slate-400'
            }`}
          >
            {t.pendingToCollect}
          </span>
        </div>

        <div
          onClick={() => setActiveTab('BORROWED')}
          className={`p-5 rounded-3xl border cursor-pointer transition-all ${
            activeTab === 'BORROWED'
              ? 'bg-gradient-to-br from-rose-600 to-pink-700 text-white shadow-md shadow-rose-500/15 border-transparent'
              : 'bg-white border-slate-200/80 text-slate-800 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase">
            <span>{t.moneyBorrowed}</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums mt-1">
            {formatCurrency(totalBorrowedPendingPaise)}
          </div>
          <span
            className={`text-[11px] block mt-0.5 ${
              activeTab === 'BORROWED' ? 'text-rose-100' : 'text-slate-400'
            }`}
          >
            {t.pendingToRepay}
          </span>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex p-1 bg-slate-100 rounded-2xl max-w-sm">
        <button
          onClick={() => setActiveTab('LENT')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'LENT'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.moneyLent} ({records.filter(r => r.type === 'LENT').length})
        </button>
        <button
          onClick={() => setActiveTab('BORROWED')}
          className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'BORROWED'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.moneyBorrowed} ({records.filter(r => r.type === 'BORROWED').length})
        </button>
      </div>

      {/* Records List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        {filteredRecords.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600">
              {t.noLentBorrowed}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {t.borrowedLentSub}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRecords.map(rec => {
              const remainingPaise = Math.max(0, rec.amountPaise - (rec.repaidPaise || 0));
              const isSettled = rec.isSettled || remainingPaise === 0;

              return (
                <div key={rec.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{rec.personName}</span>
                      {rec.phoneNumber && (
                        <span className="text-xs text-slate-400">({rec.phoneNumber})</span>
                      )}
                      {isSettled ? (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-700">
                          {t.fullySettled}
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.2 rounded-full bg-amber-100 text-amber-800">
                          {t.pendingStatus}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t.date}: {rec.date}
                      {rec.dueDate ? ` • ${t.dueLabel}: ${rec.dueDate}` : ''}
                      {(rec.notes || rec.description) ? ` • ${rec.notes || rec.description}` : ''}
                    </div>
                    {rec.repaidPaise ? (
                      <div className="text-[11px] text-emerald-600 font-medium">
                        {formatCurrency(rec.repaidPaise)} / {formatCurrency(rec.amountPaise)}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span
                        className={`font-black text-sm sm:text-base tabular-nums ${
                          activeTab === 'LENT' ? 'text-indigo-600' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(remainingPaise)}
                      </span>
                      {!isSettled && (
                        <div>
                          <button
                            onClick={() => {
                              setRepaymentRecord(rec);
                              setRepayRupees(String(paiseToRupees(remainingPaise)));
                            }}
                            className="text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-full mt-0.5"
                          >
                            {t.recordRepayment}
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => setStatementRecord(rec)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      title={t.printSavePdf}
                    >
                      <Printer className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onDeleteRecord(rec.id)}
                      className="p-1 rounded-lg text-slate-300 hover:text-rose-600"
                      title={t.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ADD ENTRY MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateSubmit}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {activeTab === 'LENT' ? t.recordMoneyLent : t.recordMoneyBorrowed}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.personNameLabel}</label>
              <input
                type="text"
                required
                value={personName}
                onChange={e => setPersonName(e.target.value)}
                placeholder="e.g. Suresh Kumar, Cousin Rajesh"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.phoneOptional}
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={e => setPhoneNumber(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t.amount} (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={amountRupees}
                  onChange={e => setAmountRupees(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.date}</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.expectedReturnDate}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.notesOptional}
              </label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. For emergency hospital bill"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700"
              >
                {t.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RECORD REPAYMENT MODAL */}
      {repaymentRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleRepaySubmit}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">{t.recordRepayment}</h3>
              <button
                type="button"
                onClick={() => setRepaymentRecord(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              <strong>{repaymentRecord.personName}</strong>
              <br />
              {formatCurrency(repaymentRecord.amountPaise)} · {formatCurrency(repaymentRecord.repaidPaise || 0)}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.repaymentAmount} (₹)
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={repayRupees}
                onChange={e => setRepayRupees(e.target.value)}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setRepaymentRecord(null)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
              >
                {t.confirmRepayment}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINTABLE STATEMENT MODAL */}
      {statementRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">{t.loanStatement}</h3>
              <button
                onClick={() => setStatementRecord(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3 text-xs text-slate-800">
              <div className="text-center pb-2 border-b border-dashed border-slate-300">
                <h4 className="font-black text-sm text-slate-900">{t.appName}</h4>
                <p className="text-[11px] text-slate-500">
                  {statementRecord.type === 'LENT' ? t.moneyLent : t.moneyBorrowed}
                </p>
              </div>

              <div className="flex justify-between">
                <span className="text-slate-500">{t.personNameLabel}:</span>
                <span className="font-bold">{statementRecord.personName}</span>
              </div>
              {statementRecord.phoneNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.customerPhone}:</span>
                  <span>{statementRecord.phoneNumber}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">{t.date}:</span>
                <span>{statementRecord.date}</span>
              </div>
              {statementRecord.dueDate && (
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.dueDate}:</span>
                  <span>{statementRecord.dueDate}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">{t.amount}:</span>
                <span className="font-bold">{formatCurrency(statementRecord.amountPaise)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>{t.paidThisMonth}:</span>
                <span>{formatCurrency(statementRecord.repaidPaise || 0)}</span>
              </div>
              <div className="flex justify-between font-black text-sm text-slate-900 pt-2 border-t border-dashed border-slate-300">
                <span>{t.pendingStatus}:</span>
                <span className="text-purple-700">
                  {formatCurrency(Math.max(0, statementRecord.amountPaise - (statementRecord.repaidPaise || 0)))}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setStatementRecord(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100"
              >
                {t.closeBtn}
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                {t.printSavePdf}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
