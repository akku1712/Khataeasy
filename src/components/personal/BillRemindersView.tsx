/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Calendar,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  Bell,
  Trash2,
  X,
  CreditCard,
  Zap,
  Droplets,
  Phone,
  Home,
  GraduationCap,
  Tv,
  Flame,
  ShieldCheck
} from 'lucide-react';
import { BillReminder, BillReminderCategory, UserProfile } from '../../types';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../../utils/money';
import { getTranslation } from '../../i18n/translations';

interface BillRemindersViewProps {
  user: UserProfile;
  reminders: BillReminder[];
  onAddReminder: (reminder: Omit<BillReminder, 'id' | 'createdAt'>) => void;
  onTogglePaid: (id: string) => void;
  onDeleteReminder: (id: string) => void;
}

export const BillRemindersView: React.FC<BillRemindersViewProps> = ({
  user,
  reminders,
  onAddReminder,
  onTogglePaid,
  onDeleteReminder,
}) => {
  const t = getTranslation(user.language);

  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'OVERDUE' | 'PAID'>('PENDING');

  // Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BillReminderCategory>('Electricity');
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [amountRupees, setAmountRupees] = useState('');
  const [notes, setNotes] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredReminders = reminders.filter(r => {
    const isOverdue = !r.isPaid && r.dueDate < todayStr;
    if (activeFilter === 'PENDING') return !r.isPaid;
    if (activeFilter === 'OVERDUE') return isOverdue;
    if (activeFilter === 'PAID') return r.isPaid;
    return true;
  });

  const totalPendingPaise = reminders
    .filter(r => !r.isPaid)
    .reduce((sum, r) => sum + (r.amountPaise || 0), 0);

  const overdueCount = reminders.filter(r => !r.isPaid && r.dueDate < todayStr).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amountRupees) return;

    onAddReminder({
      userId: user.id,
      title: title.trim(),
      category,
      dueDate,
      amountPaise: rupeesToPaise(Number(amountRupees)),
      isPaid: false,
      autoRemind: true,
      notes: notes.trim() || undefined,
    });

    setTitle('');
    setAmountRupees('');
    setNotes('');
    setIsAddOpen(false);
  };

  const getCategoryIcon = (cat: BillReminderCategory) => {
    switch (cat) {
      case 'Electricity':
        return <Zap className="w-5 h-5 text-amber-500" />;
      case 'Water':
        return <Droplets className="w-5 h-5 text-blue-500" />;
      case 'Mobile':
      case 'Broadband':
        return <Phone className="w-5 h-5 text-indigo-500" />;
      case 'Rent':
        return <Home className="w-5 h-5 text-rose-500" />;
      case 'School fees':
        return <GraduationCap className="w-5 h-5 text-purple-500" />;
      case 'DTH':
        return <Tv className="w-5 h-5 text-emerald-500" />;
      case 'Gas Cylinder':
        return <Flame className="w-5 h-5 text-orange-500" />;
      case 'Insurance':
      case 'Loan EMI':
      case 'Credit Card':
        return <CreditCard className="w-5 h-5 text-teal-500" />;
      default:
        return <Calendar className="w-5 h-5 text-slate-500" />;
    }
  };

  const categories: BillReminderCategory[] = [
    'Electricity',
    'Water',
    'Mobile',
    'Broadband',
    'Rent',
    'School fees',
    'DTH',
    'Gas Cylinder',
    'Insurance',
    'Loan EMI',
    'Credit Card',
    'Other',
  ];

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Calendar className="w-6 h-6 text-amber-500" />
            Household Bill Reminders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Never miss power, water, rent, school fee or loan EMI due dates
          </p>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm shadow-amber-500/20 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Bill Reminder
        </button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Pending Bills Amount</span>
          <div className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums mt-1">
            {formatCurrency(totalPendingPaise)}
          </div>
          <span className="text-[11px] text-slate-400">
            {reminders.filter(r => !r.isPaid).length} unpaid bills
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-amber-50 border border-amber-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-amber-800 uppercase">Overdue Bills</span>
          <div className="text-xl sm:text-2xl font-black text-amber-900 tabular-nums mt-1">
            {overdueCount}
          </div>
          <span className="text-[11px] text-amber-700">Past due date</span>
        </div>

        <div className="p-4 rounded-3xl bg-emerald-50 border border-emerald-200/80 shadow-xs">
          <span className="text-[11px] font-bold text-emerald-800 uppercase">Paid This Month</span>
          <div className="text-xl sm:text-2xl font-black text-emerald-900 tabular-nums mt-1">
            {reminders.filter(r => r.isPaid).length}
          </div>
          <span className="text-[11px] text-emerald-700">Marked as settled</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex p-1 bg-slate-100 rounded-2xl max-w-md">
        <button
          onClick={() => setActiveFilter('PENDING')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'PENDING' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Pending
        </button>
        <button
          onClick={() => setActiveFilter('OVERDUE')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'OVERDUE' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Overdue ({overdueCount})
        </button>
        <button
          onClick={() => setActiveFilter('PAID')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'PAID' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Paid
        </button>
        <button
          onClick={() => setActiveFilter('ALL')}
          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
            activeFilter === 'ALL' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          All
        </button>
      </div>

      {/* Bill Reminders List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
        {filteredReminders.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Calendar className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-600">No bill reminders in this filter</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Add your electricity, phone recharge or EMI reminder to get notified.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredReminders.map(bill => {
              const isOverdue = !bill.isPaid && bill.dueDate < todayStr;
              return (
                <div key={bill.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0">
                      {getCategoryIcon(bill.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 truncate">
                          {bill.title}
                        </span>
                        {isOverdue && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-rose-100 text-rose-700">
                            Overdue
                          </span>
                        )}
                        {bill.isPaid && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-700">
                            Paid
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Due: {bill.dueDate} • {bill.category}
                        {bill.notes && ` • ${bill.notes}`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-black text-sm sm:text-base text-slate-900 tabular-nums">
                        {formatCurrency(bill.amountPaise || 0)}
                      </div>
                      <button
                        onClick={() => onTogglePaid(bill.id)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                          bill.isPaid
                            ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                        }`}
                      >
                        {bill.isPaid ? 'Mark Unpaid' : 'Mark as Paid'}
                      </button>
                    </div>

                    <button
                      onClick={() => onDeleteReminder(bill.id)}
                      className="p-1 rounded-lg text-slate-300 hover:text-rose-600 transition-colors"
                      title="Delete reminder"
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

      {/* ADD MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Add Bill Reminder</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bill Title / Service Name
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. TSSPDCL Current Bill, Airtel WiFi, HDFC Loan"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as BillReminderCategory)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                {categories.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={amountRupees}
                  onChange={e => setAmountRupees(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Consumer No: 104928"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>

            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="flex-1 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl text-xs font-bold text-white bg-amber-500 hover:bg-amber-600"
              >
                Save Reminder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
